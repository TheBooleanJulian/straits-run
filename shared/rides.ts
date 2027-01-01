// Every vehicle in the garage, by id, so that the server can check a choice itself: it can't load the garage, which needs a browser's types.
// tests/online.test.ts compares this with RIDES and prints the list to put here when a vehicle comes or goes.
const IDS = `
aldis-own aldis-18h karrera kaymen taikun tribuno rumo hurakan maklaren vantij emora gtklass kamry-25h kamry-25 vyos-15 cyvic-16 pryus-20h cklass-20t
cklass-20d dreier-20t dreier-30t modal3-ev mazta3-20 mazta3-25 avanti-16 jass-15 jass-15h dolfyn-ev vesel-15b vesel-15i kross-18h kross-20 harryer-25h
harryer-20 otto3-ev zealion7-ev modaly-ev kx5-20 kx5-25 ex1-15t glz-20t glz-20d konna-16h konna-16t konna-ev sienda-15h sienda-15 fread-15h fread-15 alfard-25
alfard-25h nowa-20 wysh-18 sirena-12h sirena-20 odissy-20h msix-ev karnival-22d karnival-35 starya-22d starya-35 hyace-30dl hyace-27l urban-25d nv202-16
taunace-15 hylux-24d hylux-28d dmaks-30d tryton-24d rangr-20d rangr-23t sprynter-20d ambul-20d edelyver-ev elv-30d dutroh-40d kanter-30d dyner-40d forwerd-78d
rangar-77d fyter-75d skania-127d volvoe-128d gyga-98d dumper-129d dumper3-127d refuse-78d tanker-128d fireeng-69d tow-52d bucket-40d stake-30d b9dl-94d
zitaro-64d k232-93d a22-105d a95-105d b12-ev envyro-89d b5hl-48h koaster-40d zk6122-89d schoolmini-30d schoolbus-78d cbfour-04 y15-015 wayve-0125 rs150-015
nmaks-0155 adv-016 xmaks-03 ninya-04 gz-125 roadbike folding pab mobility seatscooter escooter aldis170-16 aldis170-18 hyace300-28d cyvicfe-15t cyvicfc-15t
vesel2-15h vesel2-15 krv-15t rav-police-25h kruze-police-18 imprezza-police-20 tukson-police-22d pajyro-police-30d kruzer-police-28d hylux-police-28d
sprynter-police-20d gurka-police-30d everust-ouv-20d r1250-police-125 f800-police-08 redscorpyon-04 redrhyno-20d pump-ladder-93d cpl60-127d fivetonner-69d
f55-ambulance-67d c6-ev lm312-ev k9-ev taxi-pryus50-18h taxi-ioneq-16h taxi-esix-ev taxi-pryus-20h taxi-konna-16h taxi-konna-ev taxi-latytude-20
taxi-eklass-21d taxi-ng5-ev taxi-vyano-21d taxi-vellfyre-25h taxi-nowa-20 taxi-aldis-18h taxi-kamry-25h race-farah race-wei-jie race-arjun race-mei race-daniel
`;
export const RIDE_IDS: ReadonlySet<string> = new Set(IDS.trim().split(/\s+/));
