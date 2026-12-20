# Ratbrain project notes

The project is local. Keep Git remotes unset until the owner requests publication. No token has been created by this experiment. The owner has not authorized a launch.

## Open and inspect

- Double-click **Start Ratbrain.cmd** on the configured Windows machine. Use **Proof** to export a completed run before restarting.
- The [README](../README.md) covers fresh installation, operation and the two independent recording checks.
- The browser is separate from personal Chrome sessions. Keep offline routing, isolated storage, fixed local content and the loopback-only server intact.
- Cursor motion and hold decisions use model outputs. Goal order, cue placement, typing and artwork are scripted. Preserve those distinctions in public copy.
- The local [Solana fixture](../solana/README.md) includes inert accounts and a deliberately invalid metadata URL. It is unsuitable for submission. A future launch would require a separate design, implementation and explicit authorization.

## Verification on Windows

The control and offline instruction tests passed. Chrome completed the normal and rearranged layouts with six clicks in each. The verifier rejected a changed trace. Physics replay reproduced all 2,124 observations for each included recording. The browser checks covered keyboard controls, small and large viewports, downloads and the end-to-end form. Mobile checks used Chrome viewport emulation. No physical phone or live blockchain was used.

For any change to the model, calibration, target bounds or action sequence, rerun the complete browser test and verify fresh exported logs. Keep existing evidence tied to its exact model and code version. Check the contents of the source download before any future publication.
