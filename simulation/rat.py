"""Native MuJoCo / NumPy inference for SCAMPER's walk_rear task.
Observation conventions and biomechanical model adapted from asirbu77/SCAMPER.
Apache 2.0, see LICENSE-SCAMPER and NOTICE.md. No training frameworks needed.
"""
import os
for name in ('OMP_NUM_THREADS', 'OPENBLAS_NUM_THREADS', 'MKL_NUM_THREADS'):
    os.environ[name] = '1'
from pathlib import Path
from time import perf_counter_ns
import mujoco as mj
import numpy as np

BASE = Path(__file__).resolve().parent
EFFECTORS = ('lower_arm_R','lower_arm_L','foot_R','foot_L','skull')
SENSORS = ('accelerometer','velocimeter','gyro','palm_L','palm_R','sole_L','sole_R')

def anatomy():
    rat = mj.MjSpec.from_file(str(BASE / 'rodent_no_tail_collisions.xml'))
    arena = mj.MjSpec.from_file(str(BASE / 'arena.xml'))
    for motor in rat.actuators:
        motor.gainprm[0] = motor.forcerange[1]
        motor.biastype = mj.mjtBias.mjBIAS_NONE
        motor.biasprm[:] = 0
        motor.gear[:] *= 0.9**2
    def scale(body):
        for child in body.bodies:
            child.pos[:] *= 0.9
            for g in child.geoms:
                g.fromto[:] *= 0.9
                g.size[:] *= 0.9
                g.pos[:] *= 0.9
            scale(child)
    scale(rat.body('walker'))
    base = arena.worldbody.add_frame()
    body = base.attach_body(rat.body('walker'), '', suffix='-rodent')
    body.add_freejoint(name='root')
    m = arena.compile()
    m.opt.timestep = .002
    m.opt.solver = mj.mjtSolver.mjSOL_CG
    m.opt.iterations = 10
    m.opt.ls_iterations = 5
    m.opt.noslip_iterations = 0
    return m

class Controller:
    """Deterministic PPO mode, learned movement prior and torque decoder."""
    def __init__(self):
        with np.load(BASE / 'policy.npz', allow_pickle=False) as dataset:
            self.w = {k: np.ascontiguousarray(dataset[k], dtype=np.float32) for k in dataset}
        self.layers = {}
        self.hidden = {}
        self.outputs = None
        for net in ['1.params','prior_params','decoder_params']:
            self.layers[net] = []
            for i in range(4):
                n = net + '.' + ('fc2_mean' if i==3 and net=='prior_params' else 'hidden_'+str(i))
                ln = net + '.LayerNorm_' + str(i)
                self.layers[net].append((self.w[n+'.kernel'], self.w[n+'.bias'],
                                         self.w.get(ln+'.scale'),self.w.get(ln+'.bias')))

    def network(self, x, net):
        hidden = self.hidden[net] = []
        for i,(weights,bias,scale,shift) in enumerate(self.layers[net]):
            x=x @ weights + bias
            if i == 3: return x
            x=x / (1 + np.exp(np.clip(-x,-85,85)))
            if scale is not None:
                c=x-x.mean()
                x=c * (scale / np.sqrt(np.mean(c*c)+1e-6)) + shift
            hidden.append(x)

    def __call__(self, obs):
        w = self.w
        norm = (obs - w['0.mean']) / w['0.std']
        p = (obs[-277:] - w['imitation_normalizer.proprioception.mean']) / w['imitation_normalizer.proprioception.std']
        start = perf_counter_ns()
        action = np.tanh(self.network(norm, '1.params')[:16])
        policy_end = perf_counter_ns()
        prior = self.network(p, 'prior_params')
        prior_end = perf_counter_ns()
        latent = action + prior
        motors = np.tanh(self.network(np.concatenate((latent,p)), 'decoder_params')[:38])
        end = perf_counter_ns()
        self.outputs = (action, prior, motors)
        self.elapsed = (policy_end-start, prior_end-policy_end, end-prior_end)
        return motors

    def measure(self):
        """Observe the latest CPU pass only when the display requests a pose.

        Each group summarises one eighth of a hidden layer in model order.
        Elapsed microseconds exclude observation, physics and the summaries.
        """
        if self.outputs is None:
            return None
        return dict(
            us=[round(ns / 1000) for ns in self.elapsed],
            hidden=[[np.abs(x.reshape(8, -1)).mean(axis=1).astype(float).round(4).tolist()
                     for x in self.hidden[net]] for net in self.layers],
            output=[x.astype(float).round(4).tolist() for x in self.outputs]
        )

class Rat:
    def __init__(self):
        self.model = m = anatomy()
        self.ctrl = Controller()
        self.data = mj.MjData(m)
        self.body = {m.body(i).name.removesuffix('-rodent'):i for i in range(m.nbody) if m.body(i).name.endswith('-rodent')}
        self.append = [self.body[x] for x in EFFECTORS]
        self.sensors = np.concatenate([np.arange(m.sensor(n+'-rodent').adr[0],m.sensor(n+'-rodent').adr[0]+m.sensor(n+'-rodent').dim[0]) for n in SENSORS])
        self.reset()

    def reset(self, target=(1.,0.,.2)):
        self.target = np.asarray(target,dtype=float)
        mj.mj_resetData(self.model,self.data)
        mj.mj_forward(self.model, self.data)
        self.previous=np.zeros(38)
        self.held=0
        self.ctrl.outputs=None

    def observation(self):
        d=self.data
        idx=self.body['torso']
        pos=d.xpos[idx]
        rot=d.xmat[idx].reshape(3,3)
        append=((d.xpos[self.append]-pos) @ rot).ravel()
        sensors=d.sensordata[self.sensors]
        return np.concatenate((
            self.previous, sensors, -pos @ rot, (self.target-pos) @ rot,
            d.qpos[7:],d.qvel[6:],d.qfrc_actuator,pos[2:3],d.xmat[self.body['walker'],6:],
            append,sensors,self.previous
        )).astype(np.float32)

    @property
    def head(self):
        return self.data.xpos[self.body['skull']]

    def step(self):
        u=self.ctrl(self.observation())
        if not np.isfinite(u).all(): raise ArithmeticError('Invalid motor signal')
        d=self.data
        self.previous[:] = d.ctrl
        d.ctrl[:] = u
        mj.mj_step(self.model,d,nstep=5)
        delta=self.head-self.target
        inside=np.linalg.norm(delta[:2])<=.01 and abs(delta[2])<=.02
        self.held=self.held+1 if inside else 0

    def pose(self):
        d=self.data
        face=d.xmat[self.body['skull']].reshape(3,3)
        return dict(joints={n:d.xpos[i].round(6).tolist() for n,i in self.body.items()},
                    skullX=face[:,0].tolist(),nose=(self.head+face @ [.033,0,-.006]).tolist(),
                    height=float(self.head[2]),activations=np.abs(d.ctrl[:32]).round(4).tolist(),
                    network=self.ctrl.measure())
