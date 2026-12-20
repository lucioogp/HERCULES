/* HERCULES · biblioteca de movimientos: animaciones de figura, claves técnicas y vídeos.
   Figura de perfil mirando a la derecha. Ángulos en grados: 0 = arriba, 90 = adelante (derecha),
   180 = abajo, -90 = atrás (izquierda). Cada segmento se mide desde su articulación proximal. */
(function(){
'use strict';
const GY=185, VB='0 -40 240 232';
const L={t:52,th:44,sh:42,ua:30,fa:28,foot:13,neck:6,hr:10};
const D={t:0,th:180,sh:180,ua:180,fa:180,ft:90,hn:0,lift:0};
const PAIR=['th','sh','ua','fa','ft'];
const ANG=new Set(['t','hn','th','sh','ua','fa','ft','th2','sh2','ua2','fa2','ft2']); // se interpolan por el camino más corto
const rad=a=>a*Math.PI/180;
const dir=a=>[Math.sin(rad(a)),-Math.cos(rad(a))];
const add=(p,a,l)=>{const d=dir(a);return[p[0]+d[0]*l,p[1]+d[1]*l]};
const lerp=(a,b,u)=>a+(b-a)*u;
const EASE={io:u=>u<.5?2*u*u:1-((-2*u+2)**2)/2,in:u=>u*u,out:u=>1-(1-u)*(1-u)};

/* posturas reutilizables */
const ST={};                                         // de pie
const RACK={ua:110,fa:-50};                          // barra en rack frontal
const OH={ua:0,fa:0};                                // brazos arriba
const BACKBAR={ua:-170,fa:-5};                       // barra en la espalda
const GOB={ua:170,fa:20};                            // peso en el pecho
const SQ={t:35,th:95,sh:205};                        // fondo de sentadilla
const PLANK={t:69,th:-111,sh:-111,ft:220,ua:180,fa:180};
const CHEST={t:84,th:-96,sh:-96,ft:250,ua:-70,fa:160};
const LYING={t:-90};
const HANG={ua:0,fa:0};
const HOLLOW={t:10,th:162,sh:162,ua:16,fa:16};
const ARCH={t:-12,th:196,sh:202,ua:-16,fa:-16};

/* M: id → {name, root, base, keys:[{...pose, d:ms de transición, h:ms de pausa}], props, cues, q} */
const M={
air_squat:{name:'Sentadilla al aire',keys:[{d:800,h:200},{...SQ,ua:85,fa:85,d:800,h:250}],
  cues:['Pies a la anchura de hombros, puntas un poco abiertas.','Cadera atrás y abajo hasta romper el paralelo, rodillas hacia fuera.','Talones en el suelo y pecho alto en todo el recorrido.'],q:'air squat crossfit técnica'},
back_squat:{name:'Sentadilla trasera',props:[{k:'bar'}],keys:[{...BACKBAR,d:1000,h:200},{...SQ,t:40,ua:-130,fa:35,d:1000,h:250}],
  cues:['Barra sobre los trapecios, codos hacia abajo y abdomen apretado.','Baja controlado rompiendo el paralelo con las rodillas hacia fuera.','Sube empujando el suelo con todo el pie, sin que la cadera suba antes que el pecho.'],q:'back squat crossfit técnica'},
goblet_squat:{name:'Sentadilla goblet',props:[{k:'kb',at:'h1'}],keys:[{...GOB,d:900,h:200},{...SQ,ua:205,fa:55,d:900,h:350}],
  cues:['Pesa pegada al pecho, codos por dentro de las rodillas al bajar.','Espalda neutra y talones en el suelo.','Usa la pausa abajo para abrir cadera y tobillos.'],q:'goblet squat técnica'},
thruster:{name:'Thruster',props:[{k:'bar'}],keys:[{...RACK,d:700,h:120},{...SQ,t:30,ua:140,fa:-20,d:700,h:60},{...OH,lift:3,d:550,h:250},{...RACK,d:500,h:0}],
  cues:['Barra en rack frontal con codos altos.','Sentadilla completa y, sin pausa, sube con fuerza de piernas.','Usa el impulso de la cadera para llevar la barra arriba y bloquea los brazos sobre la cabeza.'],q:'thruster crossfit técnica'},
strict_press:{name:'Press estricto',props:[{k:'bar'}],keys:[{...RACK,d:900,h:200},{...OH,d:900,h:300}],
  cues:['Barra en los hombros, agarre algo más ancho que los hombros.','Glúteos y abdomen apretados: las piernas no ayudan.','Mete la cabeza hacia atrás al subir y pásala por delante al bloquear arriba.'],q:'strict press crossfit técnica'},
push_press:{name:'Push press',props:[{k:'bar'}],keys:[{...RACK,d:600,h:200},{...RACK,t:3,th:165,sh:197,d:350,h:0},{...RACK,lift:5,ua:40,fa:-10,d:220,h:0},{...OH,d:350,h:300},{...RACK,d:600,h:0}],
  cues:['Flexión corta de rodillas (dip) con el torso vertical.','Extiende las piernas de forma explosiva y empuja la barra con ese impulso.','Bloquea arriba con la barra sobre la mitad del pie.'],q:'push press crossfit técnica'},
deadlift:{name:'Peso muerto',props:[{k:'bar'}],keys:[
  {hx:64,hy:130,t:68,B:[108,169],A1:[100,181],A2:[97,181],d:700,h:250},
  {hx:70,hy:108,t:55,B:[108,135],A1:[100,181],A2:[97,181],d:550,h:0},
  {hx:97,hy:96,t:0,B:[104,101],A1:[100,181],A2:[97,181],d:550,h:300},
  {hx:70,hy:108,t:55,B:[108,135],A1:[100,181],A2:[97,181],d:600,h:0}],
  cues:['Barra sobre la mitad del pie y pegada a las piernas en todo el recorrido.','Espalda neutra y dorsales activos antes de despegar.','Empuja el suelo con las piernas y termina con la cadera extendida, sin echarte atrás.'],q:'deadlift crossfit técnica'},
kb_deadlift:{name:'Peso muerto con kettlebell',props:[{k:'kb',at:'h1'}],keys:[{t:62,th:115,sh:195,d:900,h:200},{d:900,h:250}],
  cues:['Kettlebell entre los pies.','Cadera atrás con la espalda recta.','Aprieta glúteos arriba.'],q:'kettlebell deadlift técnica'},
good_morning:{name:'Good morning',props:[{k:'bar'}],keys:[{...BACKBAR,d:1000,h:200},{t:80,th:170,sh:185,ua:-95,fa:75,d:1000,h:250}],
  cues:['Rodillas ligeramente flexionadas y fijas.','Lleva la cadera atrás hasta notar los isquios, con la espalda neutra.','Sube apretando glúteos.'],q:'good morning barbell técnica'},
power_clean:{name:'Power clean',props:[{k:'bar'}],keys:[
  {hx:64,hy:130,t:68,B:[108,169],A1:[100,181],A2:[97,181],d:600,h:200},
  {hx:70,hy:108,t:55,B:[108,135],A1:[100,181],A2:[97,181],d:450,h:0},
  {hx:92,hy:91,t:-8,B:[105,96],A1:[100,176],A2:[97,176],ft:135,ft2:135,d:200,h:0},
  {hx:98,hy:92,t:0,B:[108,62],es:'u',A1:[100,176],A2:[97,176],ft:135,ft2:135,d:160,h:0},
  {hx:88,hy:112,t:10,B:[108,57],es:'f',A1:[100,181],A2:[97,181],d:170,h:250},
  {hx:97,hy:96,t:0,B:[109,41],es:'f',A1:[100,181],A2:[97,181],d:500,h:300},
  {hx:94,hy:98,t:5,B:[106,100],A1:[100,181],A2:[97,181],d:500,h:0},
  {hx:64,hy:130,t:68,B:[108,169],A1:[100,181],A2:[97,181],d:600,h:0}],
  cues:['Arranca como un peso muerto, con la barra pegada al cuerpo.','Al pasar las rodillas, extiende cadera y piernas de forma explosiva.','Métete debajo rápido y recibe en rack frontal, codos altos, en media sentadilla.'],q:'power clean crossfit técnica'},
hang_power_snatch:{name:'Hang power snatch',props:[{k:'bar'}],keys:[
  {hx:96,hy:97,t:2,B:[104,100],A1:[100,181],A2:[97,181],d:500,h:200},
  {hx:80,hy:110,t:25,B:[108,117],A1:[100,181],A2:[97,181],d:450,h:80},
  {hx:92,hy:91,t:-8,B:[104,94],A1:[100,176],A2:[97,176],ft:135,ft2:135,d:200,h:0},
  {hx:98,hy:92,t:0,B:[108,40],es:'u',A1:[100,176],A2:[97,176],ft:135,ft2:135,d:160,h:0},
  {hx:86,hy:112,t:8,B:[100,4],A1:[100,181],A2:[97,181],d:170,h:250},
  {hx:97,hy:96,t:0,B:[101,-13],A1:[100,181],A2:[97,181],d:450,h:300},
  {hx:97,hy:96,t:0,B:[112,45],es:'d',A1:[100,181],A2:[97,181],d:500,h:0},
  {hx:96,hy:97,t:2,B:[104,100],A1:[100,181],A2:[97,181],d:450,h:0}],
  cues:['Agarre ancho, barra a la altura de los muslos.','Extiende la cadera de forma explosiva y tira de la barra pegada al cuerpo.','Recibe arriba con los brazos bloqueados en media sentadilla.'],q:'hang power snatch crossfit técnica'},
front_squat:{name:'Front squat',props:[{k:'bar'}],keys:[
  {hx:97,hy:96,t:0,B:[109,41],es:'f',A1:[100,181],A2:[97,181],d:900,h:200},
  {hx:86,hy:140,t:18,B:[113,88],es:'f',A1:[100,181],A2:[97,181],d:1000,h:250}],
  cues:['Barra apoyada en los hombros, codos muy altos y apuntando al frente.','Baja con el torso vertical, rompiendo el paralelo.','Sube manteniendo los codos arriba para que la barra no caiga hacia delante.'],q:'front squat crossfit técnica'},
hang_muscle_clean:{name:'Hang muscle clean',props:[{k:'bar'}],keys:[
  {hx:96,hy:97,t:2,B:[104,100],A1:[100,181],A2:[97,181],d:500,h:200},
  {hx:84,hy:106,t:22,B:[108,116],A1:[100,181],A2:[97,181],d:450,h:60},
  {hx:93,hy:92,t:-6,B:[105,95],A1:[100,176],A2:[97,176],ft:135,ft2:135,d:220,h:0},
  {hx:97,hy:94,t:0,B:[108,62],es:'u',A1:[100,176],A2:[97,176],ft:135,ft2:135,d:220,h:0},
  {hx:97,hy:96,t:0,B:[109,41],es:'f',A1:[100,181],A2:[97,181],d:220,h:350},
  {hx:97,hy:96,t:0,B:[106,70],es:'d',A1:[100,181],A2:[97,181],d:450,h:0},
  {hx:96,hy:97,t:2,B:[104,100],A1:[100,181],A2:[97,181],d:400,h:0}],
  cues:['Desde la cadera, extiende piernas y cadera de forma explosiva.','Tira con los codos altos y hacia fuera, la barra pegada al cuerpo.','Gira los codos por delante a rack sin volver a flexionar las rodillas.'],q:'hang muscle clean'},
hang_power_clean:{name:'Hang power clean',props:[{k:'bar'}],keys:[
  {hx:96,hy:97,t:2,B:[104,100],A1:[100,181],A2:[97,181],d:500,h:200},
  {hx:84,hy:106,t:22,B:[108,116],A1:[100,181],A2:[97,181],d:450,h:60},
  {hx:92,hy:91,t:-8,B:[105,96],A1:[100,176],A2:[97,176],ft:135,ft2:135,d:200,h:0},
  {hx:98,hy:92,t:0,B:[108,62],es:'u',A1:[100,176],A2:[97,176],ft:135,ft2:135,d:160,h:0},
  {hx:88,hy:112,t:10,B:[108,57],es:'f',A1:[100,181],A2:[97,181],d:170,h:250},
  {hx:97,hy:96,t:0,B:[109,41],es:'f',A1:[100,181],A2:[97,181],d:450,h:300},
  {hx:97,hy:96,t:0,B:[106,70],es:'d',A1:[100,181],A2:[97,181],d:450,h:0},
  {hx:96,hy:97,t:2,B:[104,100],A1:[100,181],A2:[97,181],d:400,h:0}],
  cues:['Barra a la altura de la cadera, ligera flexión de rodillas.','Extiende cadera y piernas de forma explosiva.','Métete debajo rápido y recibe en rack frontal en media sentadilla.'],q:'hang power clean crossfit técnica'},
snatch_balance:{name:'Snatch balance',props:[{k:'bar'}],keys:[
  {hx:97,hy:96,t:0,B:[90,41],es:'d',A1:[100,181],A2:[97,181],d:600,h:250},
  {hx:93,hy:106,t:4,B:[88,51],es:'d',A1:[100,181],A2:[97,181],d:300,h:0},
  {hx:86,hy:138,t:24,B:[102,32],A1:[100,181],A2:[97,181],d:280,h:400},
  {hx:97,hy:96,t:0,B:[100,-13],A1:[100,181],A2:[97,181],d:700,h:250},
  {hx:97,hy:96,t:0,B:[90,41],es:'d',A1:[100,181],A2:[97,181],d:600,h:0}],
  cues:['Barra en la espalda con agarre de snatch.','Dip corto y empuja tu cuerpo hacia abajo, bajo la barra.','Recibe en overhead squat con los brazos bloqueados y ponte de pie.'],q:'snatch balance técnica'},
hang_muscle_snatch:{name:'Hang muscle snatch',props:[{k:'bar'}],keys:[
  {hx:96,hy:97,t:2,B:[104,100],A1:[100,181],A2:[97,181],d:500,h:200},
  {hx:84,hy:106,t:22,B:[108,116],A1:[100,181],A2:[97,181],d:450,h:60},
  {hx:93,hy:92,t:-6,B:[105,95],A1:[100,176],A2:[97,176],ft:135,ft2:135,d:220,h:0},
  {hx:97,hy:94,t:0,B:[108,45],es:'u',A1:[100,176],A2:[97,176],ft:135,ft2:135,d:220,h:0},
  {hx:97,hy:96,t:0,B:[101,-13],A1:[100,181],A2:[97,181],d:260,h:350},
  {hx:97,hy:96,t:0,B:[112,45],es:'d',A1:[100,181],A2:[97,181],d:500,h:0},
  {hx:96,hy:97,t:2,B:[104,100],A1:[100,181],A2:[97,181],d:400,h:0}],
  cues:['Agarre ancho, barra en la cadera.','Extiende y tira con los codos altos, la barra pegada al cuerpo.','Gira y empuja la barra arriba sin volver a flexionar las rodillas.'],q:'hang muscle snatch'},
ohs:{name:'Overhead squat',props:[{k:'bar'}],keys:[{ua:-5,fa:-5,d:1000,h:200},{...SQ,t:28,ua:-12,fa:-12,d:1100,h:300}],
  cues:['Agarre ancho y brazos bloqueados.','Empuja la barra hacia el techo durante toda la bajada.','La barra se mantiene sobre la mitad del pie.'],q:'overhead squat técnica crossfit'},
db_snatch:{name:'Snatch con mancuerna',props:[{k:'db',at:'h1'}],keys:[{t:60,th:115,sh:195,ua2:170,fa2:170,d:600,h:150},{lift:4,ua:90,fa:40,ua2:180,fa2:180,d:220,h:0},{ua:5,fa:6,ua2:180,fa2:180,d:200,h:300},{t:60,th:115,sh:195,ua2:170,fa2:170,d:700,h:0}],
  cues:['Mancuerna entre los pies, espalda recta.','Extiende la cadera y tira con el codo alto, pegada al cuerpo.','Recibe con el brazo bloqueado y cambia de mano en cada repetición.'],q:'dumbbell snatch crossfit técnica'},
kb_swing_ru:{name:'Kettlebell swing ruso',props:[{k:'kb',at:'h1'}],keys:[{t:62,th:160,sh:192,ua:196,fa:200,d:600,h:0},{t:-4,ua:90,fa:90,d:600,h:100}],
  cues:['Bisagra de cadera, no sentadilla.','La fuerza viene de extender la cadera; los brazos solo guían.','La pesa sube a la altura de los ojos.'],q:'russian kettlebell swing técnica'},
kb_swing:{name:'Kettlebell swing',props:[{k:'kb',at:'h1'}],keys:[{t:62,th:160,sh:192,ua:196,fa:200,e:'out',d:340,h:0},{t:5,ua:95,fa:95,e:'in',d:340,h:0},{t:-4,ua:5,fa:5,e:'out',d:340,h:60},{t:5,ua:95,fa:95,e:'in',d:340,h:0}],
  cues:['Bisagra de cadera y espalda neutra.','Extiende la cadera con fuerza.','Termina con la pesa sobre la cabeza y los brazos bloqueados (versión americana).'],q:'american kettlebell swing crossfit'},
wall_ball:{name:'Wall ball',props:[{k:'wall'},{k:'ball'}],keys:[{...GOB,d:600,h:0},{...SQ,t:30,ua:185,fa:45,d:650,h:80},{ua:20,fa:15,lift:3,d:280,h:0,ball:[170,-5]},{ua:30,fa:30,d:300,h:0,ball:[185,-28]},{...GOB,d:450,h:120}],
  cues:['Balón a la altura de la barbilla, codos abajo.','Sentadilla completa y sube explosivo.','Lanza al objetivo con brazos y piernas a la vez, y recibe bajando directo a la siguiente sentadilla.'],q:'wall ball crossfit técnica'},
pushup:{name:'Flexión',root:'hands',bar:[168,GY],keys:[{...PLANK,d:700,h:150},{...CHEST,d:700,h:100}],
  cues:['Cuerpo en bloque de cabeza a talones.','Codos a unos 45° del cuerpo.','El pecho toca el suelo y bloqueas los brazos arriba. Escala con rodillas o en banco.'],q:'push up crossfit técnica'},
burpee:{name:'Burpee',keys:[{hx:105,d:350,h:80},{t:70,th:100,sh:212,ua:178,fa:178,hx:95,d:300,h:0},{...PLANK,hx:102,d:280,h:0},{...CHEST,hx:116,d:280,h:80},{...PLANK,hx:102,d:280,h:0},{t:70,th:100,sh:212,ua:178,fa:178,hx:95,d:300,h:0},{ua:10,fa:10,lift:20,hx:102,d:280,h:0},{hx:105,d:250,h:200}],
  cues:['Pecho y muslos tocan el suelo.','Sube los pies junto a las manos de un salto.','Salto con palmada por encima de la cabeza y la cadera extendida.'],q:'burpee crossfit técnica'},
inchworm:{name:'Inchworm',keys:[{hx:70,d:700,h:100},{t:120,hx:70,d:700,h:150},{...PLANK,hx:150,d:900,h:200},{t:120,hx:70,d:900,h:100}],
  cues:['Piernas casi estiradas al bajar las manos.','Camina con las manos hasta la plancha sin hundir la cadera.','Vuelve caminando con las manos y sube despacio.'],q:'inchworm exercise'},
inchworm_pushup:{name:'Inchworm + flexión',keys:[{hx:70,d:700,h:100},{t:120,hx:70,d:700,h:150},{...PLANK,hx:150,d:900,h:100},{...CHEST,hx:164,d:600,h:80},{...PLANK,hx:150,d:600,h:100},{t:120,hx:70,d:900,h:100}],
  cues:['Camina con las manos hasta la plancha.','Haz una flexión completa.','Vuelve con las manos hacia los pies con las piernas casi estiradas.'],q:'inchworm push up'},
glute_bridge:{name:'Puente de glúteo',base:{...LYING,th:45,sh:160,ua:95,fa:95,hx:130},keys:[{d:700,h:150},{t:-112,th:72,sh:172,d:700,h:400}],
  cues:['Tumbado, pies apoyados cerca de los glúteos.','Empuja con los talones y sube la cadera hasta alinear rodillas, cadera y hombros.','Aprieta glúteos 1-2 segundos arriba.'],q:'glute bridge técnica'},
hollow:{name:'Hollow hold',base:{t:-70,th:70,sh:70,ft:30,ua:-75,fa:-75,hx:125},keys:[{d:900,h:0},{t:-66,th:66,sh:66,ua:-72,fa:-72,d:900,h:0}],
  cues:['Zona lumbar pegada al suelo.','Brazos y piernas estirados y separados del suelo.','Si la lumbar se despega, sube más piernas o flexiona rodillas.'],q:'hollow hold crossfit'},
superman:{name:'Superman',base:{t:90,th:-90,sh:-90,ft:-90,ua:90,fa:90,hx:120},keys:[{d:700,h:150},{t:76,th:-76,sh:-76,ua:72,fa:72,d:700,h:500}],
  cues:['Boca abajo, brazos estirados al frente.','Eleva brazos, pecho y piernas a la vez.','Mira al suelo para mantener el cuello neutro.'],q:'superman exercise'},
situp:{name:'Abmat sit-up',props:[{k:'abmat'}],base:{...LYING,th:35,sh:150,ua:-90,fa:-90,hx:120},keys:[{d:650,h:100},{t:20,ua:60,fa:60,d:650,h:100}],
  cues:['Abmat bajo la zona lumbar, plantas de los pies juntas o apoyadas.','Toca el suelo detrás de la cabeza con las manos.','Sube y toca los pies.'],q:'abmat sit up crossfit'},
side_plank:{name:'Plancha lateral',base:{t:78,th:-102,sh:-102,ft:-90,ua:180,fa:90,ua2:0,fa2:0,hx:110},keys:[{d:1200,h:300},{t:82,th:-98,sh:-98,d:1200,h:300}],
  cues:['Codo bajo el hombro.','Cuerpo en línea recta, cadera alta.','Aguanta respirando sin dejar caer la cadera.'],q:'side plank técnica'},
bird_dog:{name:'Bird dog',base:{t:90,th:180,sh:-90,ft:-90,ua:180,fa:180,hx:100},keys:[{ua2:180,fa2:180,th2:180,sh2:-90,d:700,h:150},{ua:88,fa:88,ua2:180,fa2:180,th2:-90,sh2:-90,d:700,h:500}],
  cues:['A cuatro patas, manos bajo hombros y rodillas bajo cadera.','Estira brazo y pierna contrarios sin mover la cadera.','Alterna lados despacio.'],q:'bird dog exercise'},
row:{name:'Remo (ergómetro)',root:'hip',props:[{k:'rower'},{k:'chain'}],keys:[{hx:125,hy:167,t:25,th:50,sh:160,ft:20,ua:85,fa:85,d:500,h:0},{hx:96,hy:167,t:18,th:80,sh:100,ft:20,ua:85,fa:85,d:350,h:0},{hx:80,hy:167,t:-25,th:90,sh:90,ft:10,ua:165,fa:55,d:350,h:120},{hx:84,hy:167,t:15,th:90,sh:90,ft:10,ua:85,fa:85,d:350,h:0}],
  cues:['Orden al tirar: piernas, cadera y brazos.','Orden al volver: brazos, cadera y piernas.','La cadena va recta y las rodillas no se doblan hasta que las manos las han pasado.'],q:'rowing machine technique crossfit'},
bike:{name:'Bici (assault/echo)',root:'hip',props:[{k:'bike'}],keys:[{hx:95,hy:112,t:18,th:110,sh:200,th2:150,sh2:150,ua:100,fa:80,ua2:120,fa2:60,d:250,h:0},{hx:95,hy:112,t:18,th:130,sh:170,th2:130,sh2:200,ua:110,fa:70,ua2:110,fa2:70,d:250,h:0},{hx:95,hy:112,t:18,th:150,sh:150,th2:110,sh2:200,ua:120,fa:60,ua2:100,fa2:80,d:250,h:0},{hx:95,hy:112,t:18,th:130,sh:200,th2:130,sh2:170,ua:110,fa:70,ua2:110,fa2:70,d:250,h:0}],
  cues:['Ajusta el sillín: rodilla casi estirada abajo.','Empuja y tira de los brazos a la vez que pedaleas.','Torso estable; el ritmo lo marcan las piernas.'],q:'assault bike technique'},
run:{name:'Carrera',keys:[{t:10,th:140,sh:210,th2:208,sh2:255,ua:150,fa:65,ua2:205,fa2:120,d:180,h:0},{t:10,th:178,sh:188,th2:170,sh2:250,ua:180,fa:100,ua2:180,fa2:100,lift:6,d:180,h:0},{t:10,th2:140,sh2:210,th:208,sh:255,ua2:150,fa2:65,ua:205,fa:120,d:180,h:0},{t:10,th2:178,sh2:188,th:170,sh:250,ua2:180,fa2:100,ua:180,fa:100,lift:6,d:180,h:0}],
  cues:['Zancada corta con el pie cayendo bajo la cadera.','Torso un poco inclinado hacia delante y brazos relajados a 90°.','Respira por ritmo: no salgas a tope en la primera vuelta.'],q:'running technique crossfit'},
walk:{name:'Caminar',keys:[{th:160,sh:180,th2:200,sh2:200,ua:165,fa:150,ua2:195,fa2:190,d:450,h:0},{th:180,sh:180,th2:180,sh2:195,ua:180,fa:170,ua2:180,fa2:170,d:450,h:0},{th2:160,sh2:180,th:200,sh:200,ua2:165,fa2:150,ua:195,fa:190,d:450,h:0},{th2:180,sh2:180,th:180,sh:195,ua2:180,fa2:170,ua:180,fa:170,d:450,h:0}],
  cues:['Respira por la nariz y baja pulsaciones.','Pasos tranquilos y hombros sueltos.'],q:'cool down walk breathing'},
farmer_carry:{name:'Farmer carry',props:[{k:'db',at:'h1'},{k:'db',at:'h2'}],keys:[{th:160,sh:180,th2:200,sh2:200,d:400,h:0},{th:180,sh:180,th2:180,sh2:195,d:400,h:0},{th2:160,sh2:180,th:200,sh:200,d:400,h:0},{th2:180,sh2:180,th:180,sh:195,d:400,h:0}],
  cues:['Pecho alto y hombros atrás.','Abdomen firme y pasos cortos y rápidos.','Agarre fuerte: no dejes que las pesas toquen las piernas.'],q:'farmer carry técnica'},
lunge:{name:'Zancada',keys:[{d:700,h:100},{th:95,sh:182,th2:196,sh2:265,ft2:200,d:700,h:200},{d:700,h:100},{th2:95,sh2:182,th:196,sh:265,ft:200,d:700,h:200}],
  cues:['Paso largo con el torso vertical.','La rodilla de atrás roza el suelo.','La rodilla de delante sigue la línea del pie. Alterna piernas.'],q:'lunge técnica crossfit'},
goblet_lunge:{name:'Zancada goblet',props:[{k:'kb',at:'h1'}],base:{...GOB},keys:[{d:700,h:100},{th:95,sh:182,th2:196,sh2:265,ft2:200,d:700,h:200},{d:700,h:100},{th2:95,sh2:182,th:196,sh:265,ft:200,d:700,h:200}],
  cues:['Pesa pegada al pecho con los codos abajo.','Rodilla de atrás al suelo con el torso vertical.','Empuja con el talón de delante para subir.'],q:'goblet lunge técnica'},
db_lunge:{name:'Zancada con mancuernas',props:[{k:'db',at:'h1'},{k:'db',at:'h2'}],keys:[{d:700,h:100},{th:95,sh:182,th2:196,sh2:265,ft2:200,d:700,h:200},{d:700,h:100},{th2:95,sh2:182,th:196,sh:265,ft:200,d:700,h:200}],
  cues:['Mancuernas a los lados y brazos estirados.','Torso vertical y rodilla de atrás al suelo.','Alterna piernas en cada repetición.'],q:'dumbbell walking lunge crossfit'},
spiderman_lunge:{name:'Spiderman lunge',base:{t:55,th:70,sh:186,th2:226,sh2:266,ft2:200},keys:[{ua:180,fa:180,ua2:180,fa2:180,d:700,h:300},{ua:8,fa:8,ua2:180,fa2:180,t:40,d:700,h:400}],
  cues:['Zancada profunda con las manos en el suelo por dentro del pie.','Baja la cadera para estirar el flexor de la pierna de atrás.','Gira el pecho y lleva el brazo hacia el techo.'],q:'spiderman lunge with rotation'},
cossack:{name:'Cossack squat',view:'front',feet:[166,54],base:{ft:90,ft2:-90,ua:-150,fa:-120,ua2:150,fa2:120,al:.8},keys:[{hx:110,hy:GY-80,d:900,h:150},{t:-6,hx:142,hy:GY-40,ft2:-10,d:1000,h:350},{hx:110,hy:GY-80,d:1000,h:150},{t:6,hx:78,hy:GY-40,ft:10,d:1000,h:350}],
  cues:['Pies muy separados (vista de frente).','Baja sobre una pierna con el talón en el suelo y la otra estirada, puntera arriba.','Pecho alto. Alterna lados.'],q:'cossack squat técnica'},
band_pullapart:{name:'Band pull-apart',view:'front',props:[{k:'band'}],base:{th:176,sh:180,ft:90,th2:-176,sh2:180,ft2:-90},keys:[{ua:90,fa:90,ua2:-90,fa2:-90,al:.18,d:650,h:150},{ua:90,fa:90,ua2:-90,fa2:-90,al:1,d:650,h:350}],
  cues:['Brazos estirados al frente a la altura del pecho (vista de frente).','Abre la goma juntando escápulas.','Controla la vuelta sin encoger los hombros.'],q:'band pull apart técnica'},
pvc_passthrough:{name:'Pass-through con PVC',props:[{k:'pvc'}],keys:[{ua:155,fa:155,d:700,h:100},{ua:0,fa:0,d:700,h:100},{ua:-150,fa:-150,d:700,h:100},{ua:0,fa:0,d:700,h:100}],
  cues:['Agarre ancho y brazos estirados.','Pasa el palo por encima de la cabeza hasta la espalda sin doblar los codos.','Cierra el agarre poco a poco a medida que ganes movilidad.'],q:'pvc pass through'},
scap_pullup:{name:'Scap pull-up',root:'hands',bar:[120,-15],props:[{k:'pullbar'}],keys:[{...HANG,d:600,h:150},{ua:16,fa:-16,t:-4,d:600,h:300}],
  cues:['Colgado con los brazos estirados.','Baja los hombros lejos de las orejas sin doblar los codos.','Sube y baja despacio: es un movimiento corto.'],q:'scapular pull up'},
strict_pullup:{name:'Dominada estricta',root:'hands',bar:[120,-15],props:[{k:'pullbar'}],keys:[{...HANG,sh:186,d:900,h:200},{ua:160,fa:5,th:175,sh:186,d:900,h:300}],
  cues:['Colgado con los brazos estirados y el cuerpo en bloque.','Tira con los codos hacia las costillas hasta pasar la barbilla por encima de la barra.','Baja controlado hasta estirar los brazos del todo. Escala con banda o ring rows.'],q:'strict pull up crossfit técnica'},
kip_swing:{name:'Kip swing',root:'hands',bar:[120,-15],props:[{k:'pullbar'}],keys:[{...ARCH,d:600,h:0},{...HOLLOW,d:600,h:0}],
  cues:['Alterna arco (pecho delante de la barra) y hollow (pies delante).','Brazos estirados: el movimiento nace de los hombros.','Mantén el abdomen firme para que el balanceo sea compacto.'],q:'kip swing crossfit'},
kipping_pullup:{name:'Dominada con kipping',root:'hands',bar:[120,-15],props:[{k:'pullbar'}],keys:[{...ARCH,d:450,h:0},{...HOLLOW,d:350,h:0},{ua:160,fa:5,t:5,th:165,sh:170,d:330,h:80},{...HOLLOW,d:380,h:0}],
  cues:['Dos o tres kip swings para coger ritmo.','Desde el hollow, abre la cadera y tira de la barra hacia la cadera.','Al bajar, empuja la barra para volver al arco.'],q:'kipping pull up crossfit técnica'},
t2b:{name:'Toes-to-bar',root:'hands',bar:[120,-15],props:[{k:'pullbar'}],keys:[{...ARCH,d:500,h:0},{...HOLLOW,d:350,h:0},{t:-20,th:15,sh:15,ft:0,ua:30,fa:30,d:380,h:60},{...HOLLOW,d:420,h:0}],
  cues:['Colgado con los brazos estirados y kip swing corto.','Tira de la barra hacia abajo con los brazos mientras subes los pies.','Los pies tocan la barra entre las manos. Escala con knee raises.'],q:'toes to bar crossfit técnica'},
knee_raise:{name:'Knee raise',root:'hands',bar:[120,-15],props:[{k:'pullbar'}],keys:[{...HANG,d:600,h:100},{...HANG,th:85,sh:180,t:-5,d:600,h:200}],
  cues:['Colgado y con el abdomen activo.','Sube las rodillas al pecho sin balancearte.','Baja controlado.'],q:'hanging knee raise'},
ring_row:{name:'Ring row',root:'hands',bar:[150,70],props:[{k:'rings'}],keys:[{t:71,th:-109,sh:-109,ft:-10,ua:0,fa:0,d:800,h:150},{t:52,th:-128,sh:-128,ft:-10,ua:-150,fa:20,d:800,h:300}],
  cues:['Cuerpo en bloque y talones apoyados.','Tira de las anillas hasta el pecho con los codos pegados.','Cuanto más horizontal estés, más difícil.'],q:'ring row crossfit'},
db_row:{name:'Remo con mancuerna',props:[{k:'db',at:'h1'}],base:{t:70,th:165,sh:190,ua2:150,fa2:175},keys:[{ua:180,fa:180,d:700,h:100},{ua:-110,fa:180,d:700,h:300}],
  cues:['Espalda recta y casi paralela al suelo, con la mano libre apoyada.','Tira con el codo hacia la cadera.','Baja estirando el brazo del todo.'],q:'dumbbell row técnica'},
box_jump:{name:'Box jump',props:[{k:'box'}],keys:[
  {hx:100,hy:96,A1:[100,181],A2:[98,181],d:600,h:150},
  {hx:90,hy:128,t:40,ua:-150,fa:-150,A1:[100,181],A2:[98,181],d:350,h:0},
  {hx:128,hy:62,t:12,ua:40,fa:30,A1:[146,112],A2:[142,114],ft:110,d:300,h:0},
  {hx:160,hy:104,t:35,ua:70,fa:70,A1:[174,136],A2:[170,136],d:220,h:80},
  {hx:172,hy:52,A1:[174,136],A2:[170,136],d:350,h:300},
  {hx:162,hy:100,t:22,ua:60,fa:60,A1:[174,136],A2:[124,181],d:650,h:100},
  {hx:128,hy:98,t:6,ua:150,fa:150,A1:[174,136],A2:[124,181],d:500,h:0},
  {hx:126,hy:96,A1:[128,181],A2:[124,181],d:450,h:250},
  {hx:100,hy:96,A1:[100,181],A2:[98,181],d:600,h:0}],
  cues:['Salto con brazos y cadera desde una media sentadilla.','Aterriza con los dos pies en la caja.','Extiende la cadera arriba y baja paso a paso para cuidar los tendones de Aquiles.'],q:'box jump crossfit técnica'},
single_under:{name:'Comba (saltos simples)',props:[{k:'rope'}],base:{ua:162,fa:120,ft:110},keys:[{rope:'up',d:130,h:0},{rope:'front',lift:4,d:130,h:0},{rope:'down',lift:6,d:130,h:0},{rope:'back',lift:2,d:130,h:0}],
  cues:['Codos pegados al cuerpo; la cuerda gira con las muñecas.','Saltos pequeños de puntillas.','Mirada al frente y ritmo constante.'],q:'jump rope technique crossfit'},
double_under:{name:'Double unders',props:[{k:'rope'}],base:{ua:162,fa:120,ft:110},keys:[{rope:'up',d:90,h:0},{rope:'front',lift:8,d:90,h:0},{rope:'down',lift:13,d:90,h:0},{rope:'back',lift:15,d:90,h:0},{rope:'up',lift:15,d:90,h:0},{rope:'front',lift:13,d:90,h:0},{rope:'down',lift:8,d:90,h:0},{rope:'back',lift:2,d:90,h:0}],
  cues:['Un salto algo más alto que en simples, con las piernas casi estiradas.','Acelera las muñecas: la cuerda pasa dos veces por salto.','Practica 3 simples + 1 doble hasta encadenarlas.'],q:'double unders crossfit técnica'},
pogo:{name:'Pogo jumps',base:{ft:115},keys:[{d:160,h:0},{lift:9,d:160,h:0}],
  cues:['Piernas casi estiradas: el rebote sale de los tobillos.','Contacto con el suelo muy corto.'],q:'pogo jumps'},
stretch_hip:{name:'Movilidad de cadera y tobillo',keys:[{...SQ,t:22,ua:95,fa:95,d:1200,h:400},{t:20,th:92,sh:218,ua:95,fa:95,d:1200,h:400}],
  cues:['Sentadilla profunda con talones en el suelo.','Lleva las rodillas hacia delante y hacia fuera de forma alterna.','Respira lento y relaja en cada exhalación.'],q:'hip ankle mobility routine crossfit'},
stretch_ham:{name:'Estiramiento de isquios y espalda baja',keys:[{d:1200,h:300},{t:120,ua:180,fa:180,d:1400,h:700}],
  cues:['Piernas casi estiradas y cadera atrás.','Deja caer el tronco y relaja el cuello.','Sin rebotes: aguanta 30-40 segundos.'],q:'hamstring stretch'},
stretch_shoulder:{name:'Estiramiento de hombro y dorsal',keys:[{ua:180,fa:180,d:900,h:150},{ua:5,fa:-150,ua2:10,fa2:-60,t:-6,d:1000,h:700}],
  cues:['Lleva el brazo por encima de la cabeza y tira suave del codo.','Inclina el tronco hacia el lado contrario.','Aguanta 30 segundos por lado.'],q:'lat stretch shoulder mobility'}
};

/* reglas de nombre → movimiento (el orden importa) */
const RULES=[
 [/descanso/,null],[/kip swing/,'kip_swing'],[/thruster/,'thruster'],[/wall ?ball/,'wall_ball'],[/swing.*rus|rusos?/,'kb_swing_ru'],[/kettlebell swing|kb swing|swings?/,'kb_swing'],
 [/kettlebell deadlift|kb deadlift|peso muerto con kettlebell/,'kb_deadlift'],[/peso muerto|deadlift/,'deadlift'],[/good ?morning/,'good_morning'],
 [/snatch.*mancuerna|mancuerna.*snatch|db snatch/,'db_snatch'],[/snatch balance/,'snatch_balance'],[/muscle snatch/,'hang_muscle_snatch'],[/hang muscle clean|muscle clean/,'hang_muscle_clean'],[/hang power clean/,'hang_power_clean'],[/progresion de snatch|overhead squat/,'ohs'],[/snatch/,'hang_power_snatch'],
 [/zancadas? goblet/,'goblet_lunge'],[/goblet/,'goblet_squat'],[/sentadilla trasera|back squat/,'back_squat'],[/sentadilla frontal|front squat/,'front_squat'],
 [/sentadillas? al aire|air squat/,'air_squat'],[/cossack/,'cossack'],[/spiderman/,'spiderman_lunge'],[/zancadas?.*mancuerna/,'db_lunge'],[/zancada|lunge/,'lunge'],
 [/press estricto|strict press/,'strict_press'],[/push ?press/,'push_press'],[/clean|progresion con barra/,'power_clean'],
 [/dominadas? estrictas?|strict pull/,'strict_pullup'],[/scap/,'scap_pullup'],[/kip swing/,'kip_swing'],[/toes.?to.?bar|t2b/,'t2b'],[/knee raise/,'knee_raise'],[/ring row/,'ring_row'],[/dominada|pull-?up/,'kipping_pullup'],
 [/inchworm.*flexion/,'inchworm_pushup'],[/inchworm/,'inchworm'],[/flexion|push-?up/,'pushup'],[/burpee/,'burpee'],[/box jump/,'box_jump'],
 [/double under|\bdu\b/,'double_under'],[/comba|single under/,'single_under'],[/pogo/,'pogo'],
 [/remo con mancuerna|dumbbell row/,'db_row'],[/remo|row/,'row'],[/bici|bike/,'bike'],[/carrera|correr|run/,'run'],[/farmer/,'farmer_carry'],[/caminar|walk/,'walk'],
 [/puente de gluteo|glute bridge/,'glute_bridge'],[/hollow/,'hollow'],[/superman/,'superman'],[/sit-?up|abmat/,'situp'],[/plancha lateral|side plank/,'side_plank'],[/bird dog/,'bird_dog'],
 [/pull-?apart/,'band_pullapart'],[/pass-?through|pvc/,'pvc_passthrough'],
 [/isquio|espalda baja/,'stretch_ham'],[/hombro|dorsal|muneca/,'stretch_shoulder'],[/cadera|tobillo|cuadriceps|gemelo|movilidad/,'stretch_hip']
];
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function one(t){const n=norm(t);for(const [re,id] of RULES)if(re.test(n))return id;return null}
function match(item){if(item&&item.move&&M[item.move])return item.move;return one(item&&item.name)}
/* varios movimientos en un ejercicio (p. ej. progresiones): «moves» o los que se nombran en el detalle */
function matchAll(item){if(item&&Array.isArray(item.moves)){const l=item.moves.filter(x=>M[x]);if(l.length)return l}
  const parts=String(item&&item.detail||'').split(/[,·;]| y /).map(one).filter(Boolean);const u=[...new Set(parts)];
  if(u.length>1)return u;const m=match(item);return m?[m]:[]}

/* ---------- cinemática ---------- */
function full(m,k){const b=m.base||{};const p={...D,...b,...k};for(const x of PAIR){const x2=x+'2';if(!(x2 in b)&&!(x2 in k))p[x2]=p[x]}return p}
function ik2(H,A,l1,l2,pick){let vx=A[0]-H[0],vy=A[1]-H[1],d=Math.hypot(vx,vy)||1;A=[A[0],A[1]];
  const dm=l1+l2-.3;if(d>dm){A[0]=H[0]+vx/d*dm;A[1]=H[1]+vy/d*dm;vx=A[0]-H[0];vy=A[1]-H[1];d=dm}
  const an=Math.acos(Math.max(-1,Math.min(1,(l1*l1+d*d-l2*l2)/(2*l1*d)))),ux=vx/d,uy=vy/d;
  const c1=[H[0]+(ux*Math.cos(an)-uy*Math.sin(an))*l1,H[1]+(ux*Math.sin(an)+uy*Math.cos(an))*l1],c2=[H[0]+(ux*Math.cos(an)+uy*Math.sin(an))*l1,H[1]+(-ux*Math.sin(an)+uy*Math.cos(an))*l1];
  return[pick(c1,c2)?c1:c2,A]}
const ik=(H,A,side)=>ik2(H,A,L.th,L.sh,(a,b)=>(a[0]-b[0])*side>0);
const PICK={u:(a,b)=>a[1]<b[1],d:(a,b)=>a[1]>b[1],f:(a,b)=>a[0]>b[0],b:(a,b)=>a[0]<b[0]};
function solve(p,m){
  const P={hip:[0,0]};const fr=m.view==='front',al=p.al==null?1:p.al;
  P.sho=add(P.hip,p.t,L.t);P.head=add(P.sho,p.t+p.hn,L.neck+L.hr);
  // de frente: cadera y hombros con anchura; miembro 1 = lado derecho de la pantalla
  P.hR=fr?[9,0]:P.hip;P.hL=fr?[-9,0]:P.hip;P.sR=fr?[P.sho[0]+15,P.sho[1]]:P.sho;P.sL=fr?[P.sho[0]-15,P.sho[1]]:P.sho;
  P.k1=add(P.hR,p.th,L.th);P.a1=add(P.k1,p.sh,L.sh);P.f1=add(P.a1,p.ft,L.foot*(fr?.7:1));
  P.k2=add(P.hL,p.th2,L.th);P.a2=add(P.k2,p.sh2,L.sh);P.f2=add(P.a2,p.ft2,L.foot*(fr?.7:1));
  P.e1=add(P.sR,p.ua,L.ua*al);P.h1=add(P.e1,p.fa,L.fa*al);P.e2=add(P.sL,p.ua2,L.ua*al);P.h2=add(P.e2,p.fa2,L.fa*al);
  let dx,dy;const root=m.root||'low';
  if(m.feet){ // pies fijos en el suelo: la cadera se mueve y las rodillas se resuelven con cinemática inversa
    dx=p.hx;dy=p.hy;for(const k in P)P[k]=[P[k][0]+dx,P[k][1]+dy];
    const legs=[['hR','k1','a1','f1',m.feet[0],1,p.ft],['hL','k2','a2','f2',m.feet[1],-1,p.ft2]];
    for(const [h,k,a,ff,ax,side,ft] of legs){const r=ik(P[h],[ax,GY-4],side);P[k]=r[0];P[a]=r[1];P[ff]=add(r[1],ft,L.foot*.7)}
    return P}
  if(p.A1&&p.A2){ // pies colocados en cada fotograma (vista de perfil, rodillas hacia delante)
    dx=p.hx;dy=p.hy;for(const k in P)P[k]=[P[k][0]+dx,P[k][1]+dy];
    for(const [k,a,ff,A,ft] of [['k1','a1','f1',p.A1,p.ft],['k2','a2','f2',p.A2,p.ft2]]){const r=ik(P.hip,A,1);P[k]=r[0];P[a]=r[1];P[ff]=add(r[1],ft,L.foot)}
    if(p.B){const r=ik2(P.sho,p.B,L.ua,L.fa,PICK[p.es||'b']);P.e1=P.e2=r[0];P.h1=P.h2=r[1]} // manos en la barra
    return P}
  if(root==='hands'){dx=m.bar[0]-P.h1[0];dy=m.bar[1]-P.h1[1]}
  else if(root==='hip'){dx=p.hx;dy=p.hy}
  else{const ks=['a1','a2','f1','f2','k1','k2','h1','h2','e1','e2','sho','hip'];let my=P.head[1]+L.hr;for(const k of ks)my=Math.max(my,P[k][1]);
    if(m.props&&m.props.some(q=>q.k==='bar'))my=Math.max(my,P.h1[1]+16);
    dx=p.hx!=null?p.hx:(m.hx||110);dy=GY-my-(p.lift||0)}
  for(const k in P)P[k]=[P[k][0]+dx,P[k][1]+dy];
  return P}
function poseAt(m,time){
  const ks=m.keys;let tot=0;for(const k of ks)tot+=(k.d||500)+(k.h||0);
  let t=time%tot,i=0;
  for(;i<ks.length;i++){const k=ks[i],seg=(k.h||0)+(ks[(i+1)%ks.length].d||500);if(t<seg)break;t-=seg}
  i=i%ks.length;const a=ks[i],b=ks[(i+1)%ks.length];
  const hold=a.h||0;const u=t<hold?0:EASE[b.e||'io'](Math.min(1,(t-hold)/(b.d||500)));
  const pa=full(m,a),pb=full(m,b),p={};
  for(const key of new Set([...Object.keys(pa),...Object.keys(pb)])){const x=pa[key],y=pb[key];p[key]=typeof x==='number'&&typeof y==='number'?(ANG.has(key)?x+(((y-x)%360+540)%360-180)*u:lerp(x,y,u)):Array.isArray(x)&&Array.isArray(y)?[lerp(x[0],y[0],u),lerp(x[1],y[1],u)]:(u<.5?x:y)}
  if(pa.hx==null&&pb.hx==null)delete p.hx;
  const A=solve(pa,m),B=solve(pb,m),P=solve(p,m);
  const ballA=pa.ball||mid(A),ballB=pb.ball||mid(B);
  P.ball=[lerp(ballA[0],ballB[0],u),lerp(ballA[1],ballB[1],u)];
  P.rope=u<.5?pa.rope:pb.rope;
  return P}
const mid=P=>[(P.h1[0]+P.h2[0])/2+7,(P.h1[1]+P.h2[1])/2-4];

/* ---------- dibujo ---------- */
const f=n=>Math.round(n*10)/10;
const ln=(a,b,c,w)=>`<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
const pl=(pts,c,w)=>`<polyline points="${pts.map(p=>f(p[0])+','+f(p[1])).join(' ')}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
function draw(m,P){
  const INK='var(--ink)',RED='var(--red)',BK='var(--mute)',W=9;
  let back='',front='',over='';
  const props=m.props||[];
  for(const q of props){
    if(q.k==='pullbar'){const [x,y]=m.bar;back+=ln([x-38,y],[x+38,y],BK,5)+ln([x-38,y],[x-38,GY],BK,3)}
    if(q.k==='rings'){const [x,y]=m.bar;back+=ln([x,-40],[x,y-8],BK,2)+`<circle cx="${x}" cy="${y}" r="8" fill="none" stroke="${BK}" stroke-width="3"/>`}
    if(q.k==='box')back+=`<rect x="142" y="${GY-45}" width="70" height="45" rx="3" fill="none" stroke="${BK}" stroke-width="4"/>`;
    if(q.k==='wall')back+=ln([205,-40],[205,GY],BK,4)+ln([196,-28],[205,-28],RED,4);
    if(q.k==='abmat')back+=`<path d="M${f(P.hip[0]-38)} ${GY} L${f(P.hip[0]-8)} ${GY} L${f(P.hip[0]-30)} ${GY-9}Z" fill="${BK}" opacity=".5"/>`;
    if(q.k==='rower'){back+=ln([40,GY-6],[200,GY-6],BK,4)+ln([200,GY-6],[214,GY-30],BK,4)+`<circle cx="214" cy="${GY-34}" r="14" fill="none" stroke="${BK}" stroke-width="4"/>`+ln([176,GY-6],[184,GY-36],BK,4)+`<rect x="${f(P.hip[0]-14)}" y="${f(P.hip[1]+4)}" width="28" height="7" rx="3" fill="${BK}"/>`}
    if(q.k==='chain')back+=ln(P.h1,[214,GY-34],BK,2);
    if(q.k==='bike'){back+=`<circle cx="150" cy="${GY-30}" r="22" fill="none" stroke="${BK}" stroke-width="4"/>`+ln([110,GY],[150,GY-30],BK,4)+ln([95,122],[150,GY-30],BK,4)+ln([150,GY-30],[175,62],BK,4)+ln([80,GY],[190,GY],BK,4)+`<rect x="81" y="118" width="28" height="7" rx="3" fill="${BK}"/>`}
  }
  // miembros traseros
  let limbs;
  if(m.view==='front'){limbs='';front+=`<path d="M${f(P.sL[0])} ${f(P.sL[1])} L${f(P.sR[0])} ${f(P.sR[1])} L${f(P.hR[0])} ${f(P.hR[1])} L${f(P.hL[0])} ${f(P.hL[1])}Z" fill="${INK}" stroke="${INK}" stroke-width="${W}" stroke-linejoin="round"/>`+pl([P.hR,P.k1,P.a1,P.f1],INK,W)+pl([P.hL,P.k2,P.a2,P.f2],INK,W)+`<circle cx="${f(P.head[0])}" cy="${f(P.head[1])}" r="${L.hr+1}" fill="${INK}"/>`+pl([P.sR,P.e1,P.h1],INK,W-1)+pl([P.sL,P.e2,P.h2],INK,W-1)}
  else{limbs=`<g opacity=".42">${pl([P.hip,P.k2,P.a2,P.f2],INK,W-1)+pl([P.sho,P.e2,P.h2],INK,W-2)}</g>`;
  front+=pl([P.sho,P.hip],INK,W+2)+pl([P.hip,P.k1,P.a1,P.f1],INK,W)+`<circle cx="${f(P.head[0])}" cy="${f(P.head[1])}" r="${L.hr+1}" fill="${INK}"/>`+pl([P.sho,P.e1,P.h1],INK,W-1)}
  for(const q of props){const at=q.at?P[q.at]:P.h1;
    if(q.k==='bar')over+=`<circle cx="${f(at[0])}" cy="${f(at[1])}" r="16" fill="none" stroke="${RED}" stroke-width="5"/><circle cx="${f(at[0])}" cy="${f(at[1])}" r="3" fill="${RED}"/>`;
    if(q.k==='kb')over+=`<path d="M${f(at[0]-5)} ${f(at[1]+3)} a5 5 0 1 1 10 0" fill="none" stroke="${RED}" stroke-width="3"/><circle cx="${f(at[0])}" cy="${f(at[1]+11)}" r="8.5" fill="${RED}"/>`;
    if(q.k==='db')over+=`<rect x="${f(at[0]-7)}" y="${f(at[1]-7)}" width="14" height="14" rx="3" fill="${RED}"/>`;
    if(q.k==='ball')over+=`<circle cx="${f(P.ball[0])}" cy="${f(P.ball[1])}" r="11" fill="${RED}"/>`;
    if(q.k==='band')over+=ln(P.h1,P.h2,RED,3);
    if(q.k==='pvc')over+=`<circle cx="${f(P.h1[0])}" cy="${f(P.h1[1])}" r="5" fill="${RED}"/>`;
    if(q.k==='rope'&&P.rope){const h=P.h1,c={up:[P.head[0],P.head[1]-58],front:[P.hip[0]+75,P.hip[1]],down:[P.hip[0],GY+22],back:[P.hip[0]-75,P.hip[1]]}[P.rope];
      const vx=c[0]-h[0],vy=c[1]-h[1],nl=Math.hypot(vx,vy)||1,px=-vy/nl*34,py=vx/nl*34;
      const path=`<path d="M${f(h[0])} ${f(h[1])} C${f(c[0]+px)} ${f(c[1]+py)} ${f(c[0]-px)} ${f(c[1]-py)} ${f(h[0])} ${f(h[1])}" fill="none" stroke="${RED}" stroke-width="2.5"/>`;
      if(P.rope==='back')back=path+back;else over+=path}
  }
  return `<line x1="-200" y1="${GY+1}" x2="440" y2="${GY+1}" stroke="var(--line)" stroke-width="3"/>`+back+limbs+front+over}
function svgAt(id,time){const m=M[id];if(!m)return'';return draw(m,poseAt(m,time))}
function keyTime(id,i){const m=M[id];let t=0;for(let j=0;j<i;j++)t+=(m.keys[j].h||0)+(m.keys[(j+1)%m.keys.length].d||500);return t+(m.keys[i].h||0)/2}

/* ---------- reproductor ---------- */
const players=new Set();let raf=0;
const reduce=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
function loop(now){raf=0;for(const pl of players){if(!pl.svg.isConnected){players.delete(pl);continue}if(pl.playing){pl.svg.innerHTML=svgAt(pl.id,now-pl.t0)}}if([...players].some(p=>p.playing))raf=requestAnimationFrame(loop)}
function box(id){const m=M[id];let tot=0;for(const k of m.keys)tot+=(k.d||500)+(k.h||0);let x0=1e9,y0=1e9,x1=-1e9,y1=GY+4;
  for(let i=0;i<=40;i++){const P=poseAt(m,tot*i/40);for(const k in P){const q=P[k];if(!Array.isArray(q))continue;const r=k==='head'?L.hr+2:(k==='h1'||k==='h2'||k==='ball')?18:6;x0=Math.min(x0,q[0]-r);x1=Math.max(x1,q[0]+r);y0=Math.min(y0,q[1]-r);y1=Math.max(y1,q[1]+r)}}
  for(const q of m.props||[]){if(q.k==='pullbar'||q.k==='rings'){y0=Math.min(y0,m.bar[1]-12);x0=Math.min(x0,m.bar[0]-42);x1=Math.max(x1,m.bar[0]+42)}if(q.k==='box'){x1=Math.max(x1,214)}if(q.k==='wall'){x1=Math.max(x1,210);y0=Math.min(y0,-32)}if(q.k==='rower'||q.k==='bike'){x0=Math.min(x0,40);x1=Math.max(x1,232)}}
  let w=x1-x0+24,h=y1-y0+16;const sz=Math.max(w,h,150);const cx=(x0+x1)/2,cy=(y0+y1)/2;
  return `${f(cx-sz/2)} ${f(Math.min(cy-sz/2,GY+10-sz))} ${f(sz)} ${f(sz)}`}
function mount(svg,id){const pl={svg,id,t0:performance.now(),playing:!reduce()};svg.setAttribute('viewBox',box(id));svg.innerHTML=svgAt(id,keyTime(id,Math.min(1,M[id].keys.length-1)));players.add(pl);if(pl.playing&&!raf)raf=requestAnimationFrame(loop);return pl}
function toggle(svg){for(const pl of players)if(pl.svg===svg){pl.playing=!pl.playing;if(pl.playing){pl.t0=performance.now();if(!raf)raf=requestAnimationFrame(loop)}return pl.playing}return false}
function video(id){const m=M[id];return'https://www.youtube.com/results?search_query='+encodeURIComponent(m?m.q:'')}

window.HMOVES={M,match,matchAll,mount,toggle,video,svgAt,keyTime,VB,box,ids:Object.keys(M)};
})();
