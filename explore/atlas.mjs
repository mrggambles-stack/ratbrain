// Topic allowlist. Paths are generated from these constants at startup, never
// from remote slugs, page code, environment variables, or observer input.
// NASA Science paths checked against https://science.nasa.gov/wp-sitemap.xml.
export const nasaPages=new Map()
function nasa(group,slugs){
  for(const item of slugs.trim().split(/\s+/)){
    const [slug,label]=item.split(':')
    const path=group+'/'+slug
    const title=label?.replaceAll('_',' ')||slug.replaceAll('-',' ').replace(/\b[a-z]/g,c=>c.toUpperCase())
    nasaPages.set(path,title)
  }
}
nasa('sun','auroras facts:Sun_facts solar-storms-and-flares sunspots what-is-the-solar-wind:Solar_wind exploration:Exploring_the_Sun')
nasa('moon','composition:Lunar_composition eclipses exploration:Moon_exploration facts:Moon_facts formation:Moon_formation solar-wind supermoons tidal-locking tides weather-on-the-moon:Lunar_weather')
nasa('earth','facts:Earth_facts')
nasa('earth/earth-observatory','blue-marble-next-generation:Blue_Marble earth-at-night what-are-phytoplankton:Phytoplankton world-of-change')
nasa('earth/explore','air-quality drought el-nino:El_Niño freshwater life-on-earth severe-storms snow-and-ice the-global-ocean')
nasa('mercury','facts:Mercury_facts exploration:Exploring_Mercury')
nasa('venus','venus-facts exploration:Exploring_Venus')
nasa('mars','facts:Mars_facts mars-relay-network moons:Martian_moons moons/phobos:Phobos moons/deimos:Deimos')
nasa('jupiter','jupiter-facts jupiter-moons exploration:Exploring_Jupiter')
nasa('jupiter/jupiter-moons',`
  adrastea aitne amalthea ananke aoede arche autonoe callirrhoe callisto carme carpo chaldene cyllene dia elara erinome
  euanthe eukelade euporie europa eurydome ganymede harpalyke hegemone helike hermippe herse himalia io iocaste isonoe
  kale kallichore kalyke kore leda lysithea megaclite metis mneme orthosie pasiphae pasithee praxidike sinope sponde
`)
nasa('saturn','facts:Saturn_facts moons:Saturn_moons exploration:Exploring_Saturn')
nasa('saturn/moons',`
  aegaeon aegir albiorix anthe atlas bebhionn bergelmir bestla calypso daphnis dione enceladus epimetheus erriapus farbauti
  fenrir fornjot greip hati helene hyperion hyrrokkin iapetus ijiraq janus jarnsaxa kari kiviuq loge methone mimas mundilfari
  narvi paaliaq pallene pan pandora phoebe polydeuces prometheus rhea siarnaq skathi skoll surtur suttungr tarqeq tarvos
  telesto tethys thrymyr titan ymir
`)
nasa('uranus','facts:Uranus_facts moons:Uranus_moons exploration:Exploring_Uranus')
nasa('uranus/moons','ariel belinda bianca caliban cordelia cressida cupid desdemona ferdinand francisco juliet mab margaret miranda oberon ophelia perdita portia prospero puck rosalind setebos stephano sycorax titania trinculo umbriel')
nasa('neptune','neptune-facts moons:Neptune_moons exploration:Exploring_Neptune')
nasa('neptune/moons','despina galatea halimede hippocamp laomedeia larissa naiad nereid neso proteus psamathe sao thalassa triton')
nasa('solar-system','meteors-meteorites solar-system-facts planet-x kuiper-belt/arrokoth-2014-mu69:Arrokoth')
nasa('solar-system/asteroids','101955-bennu:Bennu 10199-chariklo:Chariklo 16-psyche:Psyche 243-ida:Ida 25143-itokawa:Itokawa 253-mathilde:Mathilde 4-vesta:Vesta 433-eros:Eros apophis didymos dinkinesh donaldjohanson')
nasa('solar-system/comets','109p-swift-tuttle:Swift–Tuttle 19p-borrelly:Borrelly 1p-halley:Halley 2i-borisov:Borisov 2p-encke:Encke 3i-atlas:3I/ATLAS 55p-tempel-tuttle:Tempel–Tuttle 67p-churyumov-gerasimenko:Comet_67P 9p-tempel-1:Tempel_1 c-1995-o1-hale-bopp:Hale–Bopp oumuamua:ʻOumuamua')
nasa('solar-system/meteors-meteorites','delta-aquariids eta-aquarids geminids leonids lyrids meteor-showers orionids perseids quadrantids')
nasa('universe','black-holes/anatomy:Black_hole_anatomy dark-matter-dark-energy:Dark_matter galaxies/evolution:Galaxy_evolution galaxies/types:Galaxy_types observatories overview/forces:Forces search-for-life stars/types:Star_types the-big-bang')
nasa('exoplanets','can-we-find-life:Finding_life gas-giant habitable-zone how-do-planets-form:Planet_formation how-we-find-and-characterize:Finding_planets neptune-like planet-types super-earth terrestrial trappist1:TRAPPIST-1 what-is-a-light-year:Light-year whats-a-transit:Transit')
nasa('mission',`
  a-train ace:ACE aim:AIM akatsuki aqua aquarius ariel arctas:ARCTAS ariel asca:ASCA athena atlas aura awe:AWE
  bepicolombo:BepiColombo beresheet burstcube:BurstCube calipso:CALIPSO cassini cassini-huygens chandra
  chandrayaan-1 chandrayaan-2 chandrayaan-3 clementine cloudsat:CloudSat cluster cobe:COBE dart:DART
  dawn deep-impact-epoxi:Deep_Impact deep-space-1 dragonfly dynamics-explorer euclid europa-clipper explorer-1
  explorer-33 explorer-35 explorer-49 fermi gaia galex:GALEX galileo genesis geotail giotto glory goes:GOES
  grace:GRACE grail:GRAIL gravity-probe-b hayabusa hayabusa-2 helios-1 helios-2 helioswarm:HelioSwarm
  hermes herschel-space-observatory:Herschel hinode hipparcos hitomi ibex:IBEX icebridge:IceBridge
  icesat:ICESat icesat-2:ICESat-2 icon:ICON imap:IMAP insight:InSight integral:INTEGRAL iris:IRIS
  ixpe:IXPE janus jason-1 jason-3 juice:JUICE juno kaguya kepler ladee:LADEE landsat
  lisa:LISA lisa-pathfinder:LISA_Pathfinder lro:LRO lucy lunar-prospector lunar-trailblazer magellan
  mars-2020-perseverance:Perseverance mars-express mars-global-surveyor mars-observer mars-pathfinder
  mars-phoenix:Phoenix mars-reconnaissance-orbiter:MRO maven:MAVEN mer-opportunity:Opportunity
  mer-spirit:Spirit messenger:MESSENGER msl-curiosity:Curiosity nea-scout:NEA_Scout near-shoemaker:NEAR_Shoemaker
  neo-surveyor:NEO_Surveyor neowise:NEOWISE new-horizons nicer:NICER nimbus nustar:NuSTAR odyssey
  osiris-apex:OSIRIS-APEX osiris-rex:OSIRIS-REx pace:PACE pandora parker-solar-probe planck psyche
  roman-space-telescope:Roman rosetta-philae sdo:SDO seasat sofia:SOFIA soho:SOHO solar-orbiter
  spherex:SPHEREx spitzer stardust stereo:STEREO swift terra tess:TESS ulysses van-allen-probes
  venus-express veritas:VERITAS viking viking-1 viking-2 wmap:WMAP xmm-newton:XMM-Newton xrism:XRISM
`)
for(const [mission,first,last] of [['landsat',1,9],['lunar-orbiter',1,5],['mariner',1,10],['pioneer',2,11],['ranger',1,9],['surveyor',1,7]]){
  for(let n=first;n<=last;n++)nasa('mission',mission+'-'+n)
}

export const wikiTopics=`
European rabbit|Rabbit|Hare|Cottontail rabbit|Snowshoe hare|Pika|Cavy|Flying squirrel|Chipmunk|Ground squirrel|Red squirrel|Grey squirrel|Marmot|Groundhog|Prairie dog|Dormouse
Deer mouse|Wood mouse|Field mouse|Harvest mouse|Kangaroo rat|Mole (animal)|Shrew|Gerbil|Golden hamster|Mongoose|Wild boar|Mink|Sea otter|Ferret|Weasel|Stoat|Badger|Meerkat
North American beaver|Eurasian beaver|Muskrat|Chinchilla|Pangolin|Armadillo|Anteater|Bison|Buffalo|Camel|Dromedary|Llama|Alpaca|Deer|Reindeer|Moose|Elk|Antelope|Gazelle|Yak
Asian elephant|African elephant|African bush elephant|Manatee|Hippopotamus|Rhinoceros|Zebra|Donkey|Cattle|Goat|Sheep|Gorilla|Orangutan|Chimpanzee|Monkey|Macaque|Gibbon|Lemur
Marsupial|Opossum|Koala|Wombat|Kangaroo|Wallaby|Monotreme|Echidna|Platypus|Sloth|Brown bear|Black bear|Polar bear|Giant panda|Red panda|Tiger|Lion|Leopard|Snow leopard|Jaguar
Cheetah|Lynx|Bobcat|Wolf|Arctic fox|Red fox|Coyote|Dingo|Sea lion|Seal (mammal)|Walrus|Humpback whale|Blue whale|Beluga whale|Narwhal|Orca|Bottlenose dolphin|Cetacea
Peregrine falcon|Falcon|Eagle|Golden eagle|Bald eagle|Owl|Barn owl|Snowy owl|Falconry|Hawk|Kestrel|Raven|Magpie|Jay|Hummingbird|Blackbird|House sparrow|European robin|Canary|Finch
Woodpecker|Pigeon|Dove|Chicken|Duck|Mallard|Goose|Swan|Flamingo|Heron|Stork|Spoonbill|Pelican|Albatross|Puffin|King penguin|Emperor penguin|Ostrich|Emu|Kiwi (bird)|Toucan|Macaw|Cockatoo
Lizard|Gecko|Chameleon|Iguana|Tortoise|Sea turtle|Salamander|Newt|Axolotl|Amphibian|Reptile|Seahorse|Clownfish|Goldfish|Salmon|Trout|Tuna|Flying fish|Whale shark|Manta ray|Jellyfish
Crab|Lobster|Shrimp|Krill|Hermit crab|Sea star|Starfish|Sea urchin|Coral|Coral reef|Great Barrier Reef|Plankton|Phytoplankton|Squid|Giant squid|Nautilus|Cuttlefish|Mollusc|Snail|Slug
Dragonfly|Damselfly|Grasshopper|Cricket (insect)|Cicada|Firefly|Beetle|Ladybird|Bumblebee|Pollination|Moth|Monarch butterfly|Caterpillar|Silkworm|Earthworm|Arthropod|Exoskeleton
Fossil|Dinosaur|Tyrannosaurus|Triceratops|Stegosaurus|Brachiosaurus|Pterosaur|Mammoth|Woolly mammoth|Paleontology|Geology|Mineral|Crystal|Quartz|Diamond|Rock (geology)|Basalt|Granite
Volcano|Lava|Magma|Geyser|Hot spring|Glacier|Iceberg|Ice sheet|Sea ice|Lake|Waterfall|Delta|Estuary|Water cycle|Fresh water|Groundwater|Stream|Rainforest|Amazon rainforest|Jungle
Biome|Wetland|Grassland|Savanna|Taiga|Tundra|Coral Sea|Pacific Ocean|Atlantic Ocean|Indian Ocean|Arctic Ocean|Southern Ocean|Mediterranean Sea|Mount Everest|Himalayas|Alps|Andes
Canyon|Grand Canyon|Antarctica|Arctic|Polar regions of Earth|North Pole|South Pole|Equator|Latitude|Longitude|Geography|Map|Topography|Cartography|Plate tectonics|Continent|Pangaea
Air|Atmosphere of Earth|Wind|Breeze|Monsoon|Cumulus cloud|Cirrus cloud|Fog|Dew|Frost|Snowflake|Water|Ice|Water vapor|Hail|Precipitation|Lightning|Thunder|Aurora|Meteorology
Sunlight|Day|Night|Twilight|Sunrise|Sunset|Season|Winter|Summer|Spring (season)|Autumn|Equinox|Solstice|Tide|Wave (water)|Ocean current|Solar energy|Hydropower|Wind power
Photosynthesis|Chlorophyll|Leaf|Root|Branch|Pine|Maple|Birch|Redwood|Bamboo|Fern|Grass|Cactus|Orchid|Rose|Lily|Tulip|Lotus|Sunflower|Daisy|Bonsai|Rain garden|Botany|Forestry
Apple|Banana|Grape|Cherry|Blueberry|Raspberry|Strawberry|Mango|Peach|Pear|Orange (fruit)|Lemon|Coconut|Pineapple|Watermelon|Almond|Walnut|Pistachio|Acorn|Carrot|Corn|Wheat|Rice|Oat
Milky Way|Andromeda Galaxy|Local Group|Nebula|Orion Nebula|Crab Nebula|Pleiades|Globular cluster|Constellation|Zodiac|Orion (constellation)|Ursa Major|Ursa Minor|North Star|Polaris
Sirius|Vega|Betelgeuse|Rigel|Alpha Centauri|Proxima Centauri|Red giant|Red dwarf|White dwarf|Neutron star|Pulsar|Supernova|Quasar|Binary star|Stellar evolution|Main sequence|Solar flare
Sunspot|Photosphere|Corona|Lunar eclipse|Lunar phase|Full moon|New moon|Supermoon|Lunar surface|Apollo 11|Lunar rover|Moon landing|Galilean moons|Io (moon)|Europa (moon)|Ganymede (moon)
Callisto (moon)|Titan (moon)|Enceladus|Triton (moon)|Phobos (moon)|Deimos (moon)|Charon (moon)|Dwarf planet|Exoplanet|Gas giant|Ice giant|Terrestrial planet|Ceres (dwarf planet)
Meteoroid|Meteor shower|Perseids|Meteorite|Halley's Comet|Oort cloud|Solar sail|Voyager 1|Voyager 2|Voyager program|Curiosity (rover)|Perseverance (rover)|Mars rover|Space probe
Rover (space exploration)|Orbital mechanics|Geostationary orbit|Low Earth orbit|Weightlessness|Escape velocity|Orbital period|Kepler's laws of planetary motion|Astronomical unit|Light-year
Astronomical object|Observatory|Radio telescope|Radio astronomy|Visible spectrum|Infrared|Ultraviolet|Optical telescope|Lens|Mirror|Microscope|Binoculars|Prism (optics)|Refraction
Reflection (physics)|Polarization (waves)|Interference (wave propagation)|Diffraction|Laser|Acoustics|Music|Musical instrument|Piano|Guitar|Violin|Flute|Drum|Sound wave|Pitch (music)
Rhythm|Tempo|Harmony|Melody|Octave|Musical note|Musical notation|Photography|Digital photography|Camera|Photograph|Cinema|Animation|Stop motion|Pixel|Image sensor|Digital camera
Geometry|Circle|Ellipse|Triangle|Square|Hexagon|Sphere|Cube|Polygon|Polyhedron|Angle|Distance|Area|Volume|Radius|Coordinate system|Cartesian coordinate system|Symmetry|Pattern|Fractal
Probability|Statistics|Arithmetic|Algebra|Calculus|Graph (discrete mathematics)|Number|Natural number|Decimal|Binary number|Scientific notation|Metric system|Unit of measurement
Speed of light|Speed of sound|Temperature|Pressure|Density|Viscosity|Fluid dynamics|Heat|Thermodynamics|Pendulum|Inertia|Torque|Tension (physics)|Friction|Rotation|Electricity|Magnetism
Electric motor|Electric generator|Solar cell|Solar panel|Turbine|Water wheel|Wheel|Gear|Axle|Lever|Pulley|Screw (simple machine)|Bicycle|Train|Airplane|Aircraft|Glider (aircraft)|Balloon
Ship|Sailboat|Submarine|Rail transport|High-speed rail|Cable car|Electric vehicle|Automobile|Steam engine|Steam locomotive|Bridge|Suspension bridge|Lighthouse|Compass|Global Positioning System
Artificial satellite|Radar|Sonar|Radio|Antenna (radio)|Television|Telephone|Mobile phone|Smartphone|Tablet computer|Laptop|Desktop computer|Calculator|Abacus|Printing press|Typewriter
Microprocessor|Central processing unit|Graphics processing unit|Computer memory|Random-access memory|Computer hardware|Computer software|Integrated circuit|Semiconductor|Transistor
Computer simulation|Scientific visualization|Data visualization|Virtual reality|Augmented reality|Computer monitor|Touchscreen|Pointing device|Graphical user interface|Human–computer interaction
Machine vision|Robot locomotion|Bipedalism|Quadrupedalism|Locomotion|Gait|Walking|Running|Climbing|Swimming|Flight|Flight of birds|Animal navigation|Magnetoreception|Proprioception
`.trim().split(/[|\n]/)
