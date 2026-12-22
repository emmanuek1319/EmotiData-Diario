/* EmotiData · Charla de apoyo (reglas locales: sin servidor, sin IA externa, no se guarda).
   Escucha primero, valida, hace una pregunta, y en la segunda y tercera respuesta propone una acción pequeña.
   Si la frase es muy intensa, anima a hablar con una persona; si hay riesgo, muestra ayuda inmediata.
   No diagnostica ni sustituye a una persona o a un profesional. */
(function (root) {
  "use strict";
  const norm = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
  let AYUDA = "Si estás en peligro o piensas en hacerte daño, hay personas listas para escucharte ahora:\n• Línea de la Vida: 800 911 2000 (gratuita, 24 horas, todos los días)\n• Emergencias: 911\nY si puedes, avisa ahora mismo a alguien de confianza que esté cerca.";
  const R = a => a[Math.floor(Math.random() * a.length)];

  /* ---- Riesgo ---- */
  let CRISIS = /suicid|quitarme la vida|quitarse la vida|acabar con mi vida|terminar con mi vida|terminar con todo|acabar con todo|me quiero morir|quiero morir|quiero morirme|me voy a matar|matarme|no quiero vivir|ya no quiero vivir|no quiero seguir viviendo|no tengo ganas de vivir|ya no tengo ganas de vivir|ya no quiero estar aqui|no vale la pena vivir|mejor muert|mejor estaria muert|estaria mejor muert|seria mejor no estar|mejor no estar aqui|ojala no despertar|no quiero despertar|quiero desaparecer|quisiera desaparecer|hacerme dano|lastimarme|cortarme|me corto|me hago dano|pensamientos de morir|pensamientos de quitarme|he tenido esos pensamientos|si he pensado en eso/;
  const PESADO = /no puedo mas|ya no aguanto|ya no puedo|no aguanto mas|estoy harto de todo|estoy harta de todo|no le veo sentido|ya nada importa|todo da igual|soy una carga|soy un estorbo|nadie me quiere|a nadie le importo|nadie me necesita|no valgo nada|no sirvo para nada|me odio|odio mi vida|soy un fracaso|soy un inutil|estoy cansado de todo|estoy cansada de todo|no tengo ganas de nada|siento un vacio|me siento vacio|me siento vacia/;
  const AMPLIFICA = /\b(muy|mucho|demasiado|siempre|nunca|todo|todos|nada|nadie|ya no|cada dia|todos los dias|no paro|no dejo de|insoportable|horrible|terrible|desesper)/g;

  const APOYO = ["No tienes que cargar con esto solo/a: contárselo a alguien de confianza o a la psicóloga puede aliviar mucho.", "Lo que sientes merece compañía de una persona real. Hablar con la psicóloga o con alguien cercano puede ayudarte a aligerarlo."];
  const GENERALES = ["Prueba una pausa de cinco minutos: respira 4-6 y toma agua.", "Si puedes, escríbelo en tu diario: ponerlo en palabras suele aligerarlo.", "Una caminata corta o estirarte unos minutos puede ayudar a bajar la tensión.", "Elige una sola cosa pequeña que sí puedas hacer hoy y empieza por ella."];
  const CIERRES = ["Has hecho mucho al ponerlo en palabras.", "Gracias por confiar en este espacio.", "Lo estás haciendo mejor de lo que crees al seguir adelante."];
  const CH_PSI = { t: "Cómo hablar con la psicóloga", ir: null }, CH_REL = { t: "Ir a Relax", ir: "relax" }, CH_ESC = { t: "Escribirlo en mi diario", ir: "registrar" }, CH_CAM = { t: "Ver Atrévete al cambio", ir: "cambio" }, CH_ENF = { t: "Probar Enfoque", ir: "enfoque" };

  /* ---- Temas: f = señales fuertes, d = débiles; v = validar, i = acción pequeña, p = pregunta ---- */
  const TEMAS = {
    bullying: { f: /bullying|acoso|me acosan|me molestan|se burlan|me burlan|me pegan|me agreden|me amenaz|violencia|abuso|me tocan|ciberacoso|me insultan|me humillan|me hacen la vida imposible|me hacen sentir inseguro/, pr: 9, grave: true,
      v: ["Lo siento mucho. Nadie merece que lo traten así, y no es tu culpa.", "Gracias por contármelo; no es fácil. Lo que describes no está bien y mereces sentirte seguro/a."],
      i: ["Si estás en peligro ahora, llama al 911. Y busca hoy a un adulto de confianza o a la psicóloga: puedes llevar fechas y lo que pasó, aunque sea en notas cortas.", "Guarda capturas o apuntes de lo que ocurre; sirven para pedir ayuda. Y trata de no estar solo/a en los lugares donde pasa."],
      p: ["¿Estás a salvo en este momento?", "¿Hay alguien de confianza (familia, amistad, tutor) a quien puedas contárselo hoy?"], c: [CH_PSI, CH_ESC] },
    autoestima: { f: /no valgo|no sirvo|soy un fracaso|soy fracasad|soy un inutil|soy inutil|soy tonto|soy tonta|soy feo|soy fea|no soy suficiente|no soy bueno|no soy buena|me odio|nadie me quiere|a nadie le importo|soy una carga|soy un estorbo|no merezco/, d: /no puedo con nada|todo lo hago mal|siempre fallo/, pr: 8,
      v: ["Me duele leer eso. Cuando estamos mal, la mente se vuelve muy dura con nosotros, pero eso no significa que sea verdad.", "Gracias por decirlo en voz alta. Sentirte así pesa mucho, y no define quién eres."],
      i: ["Prueba esto: escribe tres cosas que hiciste hoy, aunque sean pequeñas (levantarte, contestar un mensaje, estar aquí). Cuenta como evidencia.", "Si una amistad te dijera esa frase sobre sí misma, ¿qué le responderías? Intenta decirte eso a ti."],
      p: ["¿Desde cuándo te hablas así? ¿Pasó algo que lo empeoró?", "¿Qué fue lo que desató este pensamiento hoy?"], c: [CH_ESC, CH_PSI] },
    tristeza: { f: /triste|tristeza|infeliz|deprimid|depresion|desanimad|melancol|llorar|lloro|llorando|ganas de llorar|nada me alegra|sin ganas|desmotivad|apagad|vacio|estoy harto de todo|estoy harta de todo|cansado de todo|cansada de todo|todo me pesa|me pesa todo|me siento mal|me siento fatal|me siento horrible|estoy mal|todo me sale mal|nada me sale bien|hecho polvo|hecha polvo|desdichad|miserable/, d: /\bmal\b|fatal|pesimo/, pr: 6,
      v: ["Siento que estés pasando por esto. Estar triste o infeliz es una señal de que algo te duele o te falta, y es válido.", "Gracias por contármelo. A veces no hace falta una razón concreta para sentirse así, y aun así importa."],
      i: ["Hoy basta con algo muy pequeño: tomar agua, salir cinco minutos a que te dé el aire o escribir en tu diario cómo te sientes.", "Si puedes, comparte aunque sea una frase con alguien de confianza. No tienes que explicarlo todo."],
      p: ["¿Fue algo que pasó o es una tristeza que viene de hace tiempo?", "¿Qué fue lo más pesado de hoy?"], c: [CH_ESC, CH_REL, CH_CAM] },
    panico: { f: /ataque de panico|panico|me falta el aire|no puedo respirar|taquicardia|me late muy fuerte|opresion en el pecho|me voy a desmayar|siento que me muero/, pr: 8,
      v: ["Eso se siente aterrador, pero suele pasar en minutos. Estás a salvo y no estás solo/a.", "Lo que sientes en el cuerpo es real e intenso, y suele bajar poco a poco."],
      i: ["Hagamos esto juntos: inhala por la nariz 4 segundos, suelta despacio por la boca 6 segundos, y repite 5 veces. Apoya los pies en el piso y nombra 5 cosas que ves.", "Mira a tu alrededor y nombra 5 cosas que ves, 4 que tocas, 3 que oyes, 2 que hueles y 1 que saboreas. Ve despacio."],
      p: ["¿Ya se te está pasando un poco? Si no mejora o sientes dolor fuerte en el pecho, busca ayuda médica o llama al 911."], c: [CH_REL, CH_PSI] },
    ansiedad: { f: /ansied|ansios|nervios|angusti|agobi|preocupad|me preocupa|preocupo|inquiet|me tiembla|temblor|estoy tenso|estoy tensa|no puedo parar de pensar|rumiar|pensamientos que no paran|me asusta/, pr: 6,
      v: ["Se siente muy intenso, y va a pasar. La ansiedad hace que todo parezca urgente, pero no lo es.", "Gracias por decirlo. Con tanta preocupación la mente corre más rápido que la realidad."],
      i: ["Prueba: inhala 4 segundos, suelta 6, cinco veces. Después anota lo que te preocupa y marca solo lo que puedes hacer hoy.", "Nombra 5 cosas que ves, 4 que tocas, 3 que oyes, 2 que hueles y 1 que saboreas. Ayuda a volver al presente."],
      p: ["¿Qué es lo que más te preocupa ahora mismo?", "¿Tu cuerpo la siente en el pecho, el estómago o los hombros?"], c: [CH_REL, CH_ESC, CH_CAM] },
    miedo: { f: /miedo al futuro|que sera de mi|no se que va a pasar|incertidumbre|\bmiedo\b|pavor|temor/, pr: 5,
      v: ["Es normal que lo desconocido asuste. Que tengas miedo no significa que vayas a fallar.", "El miedo suele aparecer cuando algo nos importa mucho."],
      i: ["Divide lo que viene en el siguiente paso pequeño y escribe solo ese. Lo demás se va aclarando mientras avanzas.", "Separa lo que sí depende de ti de lo que no. Pon tu energía en lo primero."],
      p: ["¿A qué le tienes más miedo?", "¿Qué sería lo peor que podría pasar, y qué harías si pasara?"], c: [CH_ESC, CH_CAM] },
    enojo: { f: /enoj|coraje|rabia|molest|frustra|harto|harta|furios|me desespera|estoy que exploto|odio a|me cae mal|injusto/, pr: 5,
      v: ["El enojo suele avisar que algo cruzó un límite. Es válido sentirlo.", "Tiene sentido que estés así; a veces la frustración se acumula."],
      i: ["Antes de reaccionar, respira hondo tres veces y mueve el cuerpo un minuto: camina, estira, sacude las manos. Después escribirlo ayuda a ver qué hay detrás.", "Date 10 minutos antes de responder a alguien o decidir algo. Luego decide con la cabeza más fría."],
      p: ["¿Qué pasó que te hizo sentir así?", "¿Qué límite sientes que te pasaron a llevar?"], c: [CH_REL, CH_ESC] },
    escuela: { f: /estres|examen|tarea|reprob|calificacion|exposicion|proyecto|entrega|presion|materia|baja academica|no voy a pasar|me van a dar de baja|semestre|cuatrimestre|rendir/, pr: 4,
      v: ["Se nota que cargas mucha presión. Es comprensible sentirse rebasado/a así.", "La escuela puede pesar mucho, y sentirte presionado/a no significa que no puedas."],
      i: ["Parte lo pendiente: elige una sola cosa, trabaja 25 minutos y descansa 5. Con la primera ronda hecha, decide la siguiente.", "Escribe tus pendientes y marca solo los 3 más importantes de hoy. Lo demás puede esperar."],
      p: ["¿Qué es lo que más te agobia: el tiempo, un examen o sentir que no alcanzas?", "¿Hay algo que puedas pedir (prórroga, asesoría, ayuda de un compañero)?"], c: [CH_ENF, CH_CAM] },
    agotamiento: { f: /agotad|cansad|sin energia|no tengo energia|burnout|desgastad|no descanso|extenuad|exhaust|me arrastro/, pr: 4,
      v: ["Se escucha que llevas mucho tiempo exigiéndote. El cansancio también cuenta.", "Estar agotado/a es una señal del cuerpo, no una falla tuya."],
      i: ["Revisa lo básico: si dormiste, si comiste y si tomaste agua. Y regálate una pausa de 10 minutos sin pantallas.", "Elige hoy una cosa para soltar o posponer. Descansar también es avanzar."],
      p: ["¿Es cansancio del cuerpo, de la mente o de ambos?", "¿Hace cuánto no tienes un descanso real?"], c: [CH_REL, CH_ENF] },
    sueno: { f: /dormir|sueno|insomni|desvel|pesadilla|no duermo|duermo mal|duermo poco/, pr: 3,
      v: ["Dormir mal desgasta todo lo demás. Es normal que te afecte.", "Las noches difíciles pasan, aunque se sientan eternas."],
      i: ["Baja las pantallas 30 minutos antes, mantén un horario parecido y haz la respiración 4-6 acostado/a. Si se te agolpan los pensamientos, anótalos para dejarlos fuera de la cama.", "Evita cafeína en la tarde y, si en 20 minutos no te duermes, levántate un rato a hacer algo tranquilo. Prueba los sonidos de Relax."],
      p: ["¿Te cuesta dormirte o te despiertas a mitad de la noche?"], c: [CH_REL] },
    soledad: { f: /\bsolo\b|\bsola\b|soledad|aislad|sin amigos|no tengo amigos|nadie me habla|me ignoran|excluid|no encajo|no tengo con quien/, pr: 6,
      v: ["Sentirse solo/a duele, y es más común de lo que parece. Gracias por decirlo.", "No estás haciendo nada mal por sentirte así. La conexión a veces empieza por algo muy pequeño."],
      i: ["Un paso pequeño: escríbele a una sola persona algo simple, como «¿cómo vas?». Y aquí también puedes empezar a poner en palabras lo que sientes.", "Sentarte cerca de alguien, saludar o compartir un meme ya cuenta como acercarte."],
      p: ["¿Hay alguien con quien te gustaría hablar más?", "¿Desde cuándo te sientes así?"], c: [CH_ESC, CH_PSI] },
    pareja: { f: /mi novi[oa]|mi pareja|terminamos|termino conmigo|ruptura|me dejo|me fue infiel|infiel|celos|mi ex\b|desamor|corazon roto|me bloqueo/, pr: 5,
      v: ["Las relaciones mueven mucho por dentro. Lo que sientes tiene sentido.", "Lo siento. Un desamor o un conflicto de pareja duele de verdad."],
      i: ["Date permiso de sentirlo sin tomar decisiones grandes hoy. Escribir lo que quisieras decirle (sin enviarlo) ayuda a soltar.", "Cuida lo básico estos días: comer, dormir y estar con gente que te quiere."],
      p: ["¿Qué fue lo que más te dolió?", "¿Cómo te gustaría sentirte dentro de una semana?"], c: [CH_ESC, CH_REL] },
    familia: { f: /mis papas|mi mama|mi papa|mi familia|mis padres|divorcio|se pelean|problemas en casa|me gritan en casa|mi hermano|mi hermana|en mi casa/, pr: 4,
      v: ["Los problemas en casa pesan porque es el lugar donde debería haber calma. Lo siento.", "Tiene sentido que te afecte; la familia nos importa mucho."],
      i: ["Si hay tensión, busca un espacio tranquilo para ti unos minutos y respira. Hablar con una persona de confianza fuera de casa también ayuda.", "Anotar lo que sientes antes de conversar ayuda a explicarte con calma."],
      p: ["¿Qué fue lo que pasó?", "¿Te sientes seguro/a en casa?"], c: [CH_ESC, CH_PSI] },
    amigos: { f: /mis amigos|mi amigo|mi amiga|me traicion|me dejaron de hablar|pelee con|nos peleamos|chisme|me excluyeron/, pr: 4,
      v: ["Los conflictos con amistades duelen mucho. Es normal que te afecte.", "Gracias por contármelo. Sentirte fuera del grupo es muy difícil."],
      i: ["Dale unos días al enojo y piensa qué quisieras decirle con calma. Un mensaje corto y honesto suele abrir camino.", "Rodéate de quien sí te hace bien mientras tanto."],
      p: ["¿Qué pasó entre ustedes?", "¿Te gustaría arreglarlo o necesitas distancia?"], c: [CH_ESC] },
    duelo: { f: /murio|fallecio|perdi a|duelo|extrano a|se fue para siempre|funeral|velorio|ya no esta con nosotros/, pr: 8,
      v: ["Lo siento muchísimo. Perder a alguien importante pesa, y no existe un tiempo correcto para el duelo.", "Gracias por confiármelo. Extrañar, enojarte o sentir vacío es parte de despedirse."],
      i: ["Si quieres, escribe aquí lo que le dirías hoy. Y busca la compañía de alguien que te escuche; no tienes que cargarlo solo/a.", "Cuida lo básico (comer, dormir, estar acompañado/a). Hay fechas en las que pesa más, y es válido."],
      p: ["¿Quieres contarme cómo era esa persona?", "¿Tienes a alguien cerca con quien estar estos días?"], c: [CH_ESC, CH_PSI] },
    culpa: { f: /\bculpa\b|culpable|verguenza|me da pena|arrepent|remordimiento|la regue|meti la pata|me siento mal por lo que hice/, pr: 5,
      v: ["Sentir culpa muestra que te importa hacer las cosas bien, pero no tienes que cargarla para siempre.", "Equivocarse es humano, y sentir vergüenza no te hace una mala persona."],
      i: ["Separa lo que sí puedes reparar (una disculpa, un cambio) de lo que ya no. Y trátate como tratarías a un amigo en tu lugar.", "Anota qué aprendiste de esto: convierte la culpa en un plan pequeño."],
      p: ["¿Qué pasó, si quieres contarlo?", "¿Hay algo que sí puedas hacer para reparar?"], c: [CH_ESC] },
    dinero: { f: /dinero|no me alcanza|deuda|desempleo|me despidieron|colegiatura|economi|no tengo para/, pr: 4,
      v: ["El estrés por dinero es muy real y desgasta. No estás solo/a en esto.", "Gracias por decirlo; cargar con preocupaciones económicas cansa mucho."],
      i: ["Anota lo que sí puedes hacer esta semana (un trámite, preguntar por una beca o apoyo) y empieza por una sola cosa.", "Pregunta en tu escuela por apoyos o becas; muchas veces existen y no se conocen."],
      p: ["¿Qué es lo que más te preocupa de esto?"], c: [CH_CAM, CH_PSI] },
    decisiones: { f: /no se que estudiar|carrera|decision|dilema|no se que elegir|indeciso|indecisa|no se que hacer con mi vida/, pr: 3,
      v: ["Decidir es difícil cuando importa tanto. Es normal sentirse dudando.", "No tienes que tener todo resuelto hoy."],
      i: ["Haz una lista corta de pros y contras, y elige un paso de bajo riesgo para probar (hablar con alguien que ya lo hace, ir a una clase).", "Pregúntate qué te daría tranquilidad dentro de un año."],
      p: ["¿Qué opciones tienes sobre la mesa?"], c: [CH_ESC] },
    motivacion: { f: /concentr|distraig|procrastin|flojera|pereza|no me motivo|no tengo motivacion|desmotiv|dejar todo para despues|no puedo empezar|no me dan ganas de estudiar/, pr: 3,
      v: ["A todos nos pasa a veces. Es difícil empezar cuando la cabeza está en otro lado.", "No es flojera sin más: a veces la mente está saturada."],
      i: ["Prueba un mini arranque: 25 minutos sin celular y después 5 de descanso. Empezar es lo más difícil, no terminar.", "Elige la tarea más pequeña y hazla primero. El impulso llega después."],
      p: ["¿Qué es lo que más te cuesta empezar?"], c: [CH_ENF, CH_CAM] },
    cuerpo: { f: /no quiero comer|no tengo hambre|me da asco mi cuerpo|me veo gord|me veo feo|me siento gord|atracon|vomit|no como/, pr: 7, grave: true,
      v: ["Gracias por confiármelo. Lo que sientes con tu cuerpo y la comida importa, y no estás solo/a.", "Lamento que te sientas así con tu cuerpo. Mereces apoyo y cuidado."],
      i: ["Esto es mejor hablarlo con la psicóloga o con tu médico; ellos pueden acompañarte de forma segura. Yo solo puedo escucharte."],
      p: ["¿Hace cuánto te sientes así?"], c: [CH_PSI, CH_ESC] },
    sustancias: { f: /alcohol|borrach|drogas|marihuana|fumo mucho|vapeo|me drogo|tomo mucho/, pr: 6, grave: true,
      v: ["Gracias por contármelo, sin juicio. A veces se usan para aguantar lo que duele.", "Es valiente decirlo. No estás solo/a en esto."],
      i: ["Hablarlo con la psicóloga o con un médico es un buen paso; pueden orientarte sin juzgarte."],
      p: ["¿Qué sientes que te ayuda a sobrellevar?"], c: [CH_PSI] },
    aburrimiento: { f: /aburrid|no tengo nada que hacer|todo es igual/, pr: 1,
      v: ["A veces el aburrimiento es la mente pidiendo algo nuevo."], i: ["Prueba algo pequeño: una caminata corta, música distinta o una meta en Atrévete al cambio."], p: ["¿Qué te gustaría hacer si tuvieras energía?"], c: [CH_CAM] },
    positivo: { f: /\bfeliz\b|\bcontent[oa]\b|\balegre\b|emocionad|me fue bien|estoy bien|todo bien|orgullos[oa]|aprobe|me siento bien|genial|excelente|chido|padre dia|me fue muy bien|me fue super bien|salio muy bien|salio bien|pase el examen|me siento muy bien/, pr: 0, bueno: true,
      v: ["¡Qué gusto leerlo! Disfruta ese momento.", "Me alegra mucho. Merece celebrarse."],
      i: ["Escribe qué lo hizo posible; mañana te servirá de recordatorio.", "Aprovecha esa energía para una micro-meta de hoy."],
      p: ["¿Qué fue lo que más te hizo sentir así?"], c: [CH_ESC, CH_CAM] }
  };

  const PRIORIDAD = [
    [/nervios[oa]?( ?a)? por ir|me da miedo ir|no se que decirle/, () => ({ t: "Es muy normal sentir nervios antes de ir. No tienes que saber qué decir: puedes empezar con «no sé por dónde empezar» y ella te guiará. Si quieres, anota aquí tres cosas que te gustaría contarle.", chips: [CH_ESC] })],
    [/^lo que siento$/, () => ({ t: "Cuéntame cómo se siente, con tus palabras: ¿es tristeza, enojo, miedo, cansancio, vacío? ¿Dónde lo notas en el cuerpo?" })],
    [/^lo que paso$/, () => ({ t: "Te escucho. Cuéntame qué pasó, a tu ritmo; no hay prisa." })],
    [/^lo que viene$/, () => ({ t: "Cuéntame qué es lo que viene y qué te preocupa de eso. Podemos verlo paso a paso." })]
  ];
  const ESPECIALES = [
    [/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)\b/, () => ({ t: R(["Hola, qué gusto. ¿Cómo estás hoy? Cuéntame lo que quieras o elige una opción.", "Hola. Estoy aquí para escucharte con calma. ¿Qué tienes en mente?"]), chips: ["Tengo ansiedad", "Estoy triste", "Mucho estrés", "Me siento solo/a"] })],
    [/gracias|muy amable|me ayudo/, () => ({ t: R(["Me alegra poder acompañarte. Aquí sigo cuando quieras.", "Con gusto. Cuídate mucho, y si lo necesitas, habla con alguien de confianza."]) })],
    [/psicolog|terapia|profesional|hablar con alguien|miedo a ir|me da pena ir|como hablar con la psicologa|quiero hablar con/, (est) => ({ t: (est && est.tema === "crisis" ? "Qué bueno que quieras hablar con la psicóloga: avísale hoy mismo o acércate a su oficina. Si sientes que no puedes esperar, usa esto:\n\n" + AYUDA + "\n\n" : "") + "Dar el primer paso cuesta, y es normal dudar. Una primera cita es solo una conversación: tú decides cuánto contar y a qué ritmo. Puedes llevar tu mes en colores para empezar desde ahí y decirle lo que te preocupa de ir. Si quieres, anota aquí lo que te gustaría decirle.", chips: [CH_ESC, { t: "Estoy nervioso/a por ir", ir: null }] })],
    [/respir/, () => ({ t: "Hagámoslo juntos: inhala 4 segundos, suelta 6 segundos, cinco veces. En Relax hay un círculo que te marca el ritmo.", chips: [CH_REL] })],
    [/5 ?4 ?3|aterriz|presente/, () => ({ t: "Técnica 5-4-3-2-1: nombra 5 cosas que ves, 4 que puedes tocar, 3 que oyes, 2 que hueles y 1 que saboreas. Ve despacio, con cada una." })],
    [/no se que siento|confund|no se que me pasa|no se explicarlo/, () => ({ t: "A veces no hay un nombre claro, y está bien. Pregúntate dónde lo sientes en el cuerpo (pecho, estómago, hombros) y si se parece más a pesadez, presión o inquietud. Luego puedes escribirlo en tu diario y ver qué color toma tu día.", chips: [CH_ESC] })],
    [/^(adios|hasta luego|nos vemos|bye)/, () => ({ t: "Cuídate mucho. Aquí estaré cuando quieras volver." })]
  ];

  const CHIPS_BASE = ["Tengo ansiedad", "Estoy triste", "Siento enojo", "Mucho estrés", "No puedo dormir", "Cómo hablar con la psicóloga"];

  /* ---------- Español mexicano: abreviaturas, emojis, sarcasmo y exageraciones (vocabulario en lexico_mx.json) ---------- */
  const LEX = { abrev: { q: "que", k: "que", xq: "porque", pq: "porque", tb: "tambien", tmb: "tambien", toy: "estoy", stoy: "estoy", ntp: "no te preocupes", nmms: "no mames", ptm: "puta madre", guey: "wey", xfa: "por favor", bn: "bien" }, sarcasmo: null,
    hiperb: /\b(?:me quiero morir|quiero morirme|me muero|me voy a morir) de (?:la |el |un |una |puro |pura )?(?:risa|pena|verguenza|hambre|sueno|flojera|calor|frio|ganas|cansancio|aburrimiento|envidia|celos|curiosidad|emocion|gusto|felicidad|nervios|miedo|hueva|oso)\b/g, ironia: "🙃😒🙄😑😏🤡" };
  const EMO_RX = [[/(?::\(|:-\(|:'\(|;_;|t_t|=\(|:c|:\[)(?=\s|$|[.,!?])/, "triste"], [/(?:>:\(|:@|>_<)(?=\s|$|[.,!?])/, "enojado"], [/(?:d:|:o|o_o)(?=\s|$|[.,!?])/, "miedo"]];
  const EMOJI_P = { triste: "😢😭😞😔😟🙁☹😿😥😓💔🥺", enojado: "😡🤬😠😤👿💢", miedo: "😨😱😧🫣", cansado: "😴🥱😪😩😫", feliz: "😀😃😄😁😆😊🙂☺🥰😍🤩😎🥳🎉❤💖💕😻🤗" };
  const escRx = x => String(x).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function prepararTexto(crudo) {
    let t = String(crudo || "").slice(0, 2000); const low = t.toLowerCase(); let extra = [];
    EMO_RX.forEach(([rx, w]) => { if (rx.test(low)) extra.push(w); });
    Object.keys(EMOJI_P).forEach(w => { for (const ch of EMOJI_P[w]) if (t.includes(ch)) { extra.push(w); break; } });
    const ironiaEmoji = [...LEX.ironia].some(ch => t.includes(ch)), slashS = /(^|\s)\/s(\s|$)/i.test(t);
    t = t.replace(/([a-záéíóúüñ])\1{2,}/gi, "$1");
    const FUNC = new Set(["y", "pero", "porque", "que", "gracias", "hoy", "ahora", "todo", "en", "con", "de", "a", "la", "el", "los", "las", "un", "una", "por", "para", "aunque", "tambien", "si", "no", "ya", "muy", "mi", "mis", "su", "se", "me", "te", "lo", "al", "del", "pues", "wey", "jaja", "xd", "bueno"]);
    let pal = norm(t).split(" ").map(w => LEX.abrev[w] || w).join(" ").split(" ");
    pal = pal.map((w, i) => w === "bien" && pal[i + 1] && !FUNC.has(pal[i + 1]) ? "muy" : w);   /* «bien gacho», «bien cansado»: aquí «bien» solo intensifica */
    let n = pal.join(" ").replace(/\bno (?:mames|manches|inventes)\b/g, "uy").replace(/\bni madres\b/g, "no");
    let sarc = false;
    const S = LEX.sarcasmo;
    if (S) {
      const pad = " " + n + " ", pos = S.positivas.filter(f => pad.includes(" " + f + " ") && !new RegExp("\\b(?:no|nunca|ni|tampoco)\\s+(?:\\w+\\s+)?" + escRx(f) + "\\b").test(n)), palabras = n.split(" ");
      let cues = 0, cat = "molestia"; const cats = {};
      S.cues.forEach(([f, p, k]) => { const hit = f.endsWith("-") ? palabras.some(w => w.startsWith(f.slice(0, -1))) : pad.includes(" " + f + " "); if (hit) { cues += p; cats[k] = (cats[k] || 0) + p; } });
      const guarda = S.guardas.some(g => pad.includes(" " + g + " ")), marca = slashS || ironiaEmoji || S.marcas.some(m => pad.includes(" " + m + " "));
      if (pad.includes(" que suerte la mia ")) { sarc = true; cat = "fracaso"; } else if (pad.includes(" gracias por nada ")) { sarc = true; cat = "molestia"; }
      else if (pos.length && (marca || (cues >= 1 && !guarda))) { sarc = true; cat = Object.keys(cats).sort((a, b) => cats[b] - cats[a])[0] || cat; }
      if (sarc) { extra = extra.filter(w => w !== "feliz"); extra.push((S.categoria_a_palabra && S.categoria_a_palabra[cat]) || "enojado molesto"); pos.forEach(f => { n = (" " + n + " ").split(" " + f + " ").join(" ").trim(); }); }
    }
    return { texto: (n + " " + extra.join(" ")).trim(), sarcasmo: sarc };
  }
  function cargarLexico(j) {
    if (!j || typeof j !== "object" || j.version !== 1) return { estado: "ignorado" };
    let frases = 0;
    Object.assign(LEX.abrev, j.abreviaturas && typeof j.abreviaturas === "object" ? j.abreviaturas : {});
    Object.keys(j.temas || {}).forEach(k => {
      const tp = TEMAS[k], d = j.temas[k]; if (!tp || !d) return;
      const fr = (d.frases || []).filter(f => typeof f === "string" && f.length >= 4 && f.length <= 60).map(escRx), ra = (d.raices || []).filter(r => typeof r === "string" && r.length >= 3 && r.length <= 20).map(escRx);
      let extra = ""; if (fr.length) extra += "|(?:^| )(?:" + fr.join("|") + ")(?= |$)"; if (ra.length) extra += "|(?:^| )(?:" + ra.join("|") + ")\\w*";
      if (extra) { try { tp.f = new RegExp(tp.f.source + extra); frases += fr.length + ra.length; } catch (e) { } }
    });
    (j.reglas || []).forEach(r => { try { const tp = TEMAS[r[1]]; if (tp && typeof r[0] === "string" && r[0].length < 200) tp.f = new RegExp(tp.f.source + "|" + r[0]); } catch (e) { } });
    const alto = (j.riesgo_alto || []).filter(f => typeof f === "string" && f.length >= 8 && f.length <= 60).map(escRx);
    if (alto.length) CRISIS = new RegExp(CRISIS.source + "|" + alto.join("|"));
    if (typeof j.hiperbole === "string" && j.hiperbole.length < 1200) { try { LEX.hiperb = new RegExp(j.hiperbole, "g"); } catch (e) { } }
    const s = j.sarcasmo; if (s && Array.isArray(s.positivas) && Array.isArray(s.cues) && Array.isArray(s.guardas) && Array.isArray(s.marcas)) LEX.sarcasmo = s;
    if (typeof j.emoji_ironia === "string") LEX.ironia = j.emoji_ironia;
    return { estado: "cargado", frases, riesgo: alto.length, sarcasmo: !!LEX.sarcasmo };
  }

  function nuevoEstado() { return { tema: null, turnos: {}, usados: {}, esperando: null, nivelMax: 0 }; }
  function elegir(est, clave, arr) { const u = est.usados[clave] = est.usados[clave] || []; let libres = arr.map((_, i) => i).filter(i => u.indexOf(i) < 0); if (!libres.length) { est.usados[clave] = u.length ? [] : u; libres = arr.map((_, i) => i); } const i = R(libres); est.usados[clave].push(i); return arr[i]; }
  function crisis(est) { est.esperando = null; est.tema = "crisis"; est.nivelMax = 3; return { t: "Gracias por decírmelo; me importa cómo estás, y lo que describes es muy pesado. No tienes que pasarlo solo/a, y mereces apoyo de una persona real ahora mismo.\n\n" + AYUDA + "\n\nSi quieres, cuéntame: ¿estás en un lugar seguro en este momento?", sos: true, chips: [{ t: "Quiero hablar con la psicóloga", ir: null }, { t: "Estoy en un lugar seguro", ir: null }], tema: "crisis", nivel: 3 }; }

  function responder(texto, est) {
    const p = prepararTexto(texto), r = responderBase(p.texto, est);
    if (p.sarcasmo && r && r.t && r.tema !== "crisis" && !r.sos) r.t = "Noto un poco de ironía en lo que escribes. Si algo te está molestando de verdad, aquí puedes decirlo sin filtro. " + r.t;
    return r;
  }
  function responderBase(texto, est) {
    est = est || (responder.estado = responder.estado || nuevoEstado());
    const n = norm(texto), nivelTxt = (n.match(AMPLIFICA) || []).length;
    if (CRISIS.test(n.replace(LEX.hiperb, " "))) return crisis(est);
    if (est.esperando === "chequeo") { est.esperando = null; if (/^(si|a veces|un poco|he pensado|claro|aveces|ya lo pense)/.test(n)) return crisis(est); if (/^(no|nunca|solo|para nada)/.test(n)) return { t: "Gracias por responderme, de verdad. Me alegra que no sea así. Aun así, lo que sientes pesa, y no tienes que aguantarlo solo/a. Si en algún momento cambia, escríbeme o habla con alguien de confianza.", chips: [CH_REL, CH_PSI], tema: "chequeo", nivel: 2 }; }
    if (est.tema === "crisis" && /seguro|estoy bien|no estoy solo|estoy con/.test(n)) return { t: "Me alegra que estés en un lugar seguro. Quédate cerca de alguien de confianza y, cuando puedas, habla con la psicóloga. Yo sigo aquí si quieres contarme más.", chips: [CH_PSI, CH_REL], tema: "crisis", nivel: 3, sos: false };
    for (const [re, fn] of PRIORIDAD) if (re.test(n)) { const r = fn(est); r.tema = "especial"; return r; }

    let mejor = null, punt = 0;
    for (const k in TEMAS) { const tp = TEMAS[k]; let s = 0; if (tp.f.test(n)) s += 3; if (tp.d && tp.d.test(n)) s += 1; if (!s) continue; s = s * 10 + tp.pr; if (tp.bueno) s -= 5; if (s > punt) { punt = s; mejor = k; } }
    const hayNeg = mejor && TEMAS[mejor].bueno && Object.keys(TEMAS).some(k => !TEMAS[k].bueno && TEMAS[k].f.test(n)); if (hayNeg) mejor = Object.keys(TEMAS).filter(k => !TEMAS[k].bueno && TEMAS[k].f.test(n))[0];
    const NEGV = /triste|\bmal\b|fatal|horrible|miedo|ansied|estres|reprob|no puedo|odio|enoj|cansad|\bsolo\b|\bsola\b|preocup|culpa|llor/;
    if (mejor && !TEMAS[mejor].bueno && TEMAS.positivo.f.test(n) && !NEGV.test(n)) mejor = "positivo";
    const pesado = PESADO.test(n), nivel = Math.min(3, (pesado ? 2 : 1) + (nivelTxt >= 2 ? 1 : 0));

    if (!mejor && !pesado) for (const [re, fn] of ESPECIALES) if (re.test(n) && n.split(" ").length <= 14) { const r = fn(est); r.tema = "especial"; return r; }
    if (!mejor && !pesado && est.tema && TEMAS[est.tema] && n.split(" ").length <= 12) mejor = est.tema; /* mensajes breves: continúa el tema anterior */
    if (!mejor) {
      if (pesado) { mejor = "autoestima"; }
      else if (n.split(" ").length >= 7) { est.tema = null; return { t: R(["Gracias por contármelo. Por lo que escribes, parece que estás pasando por algo que pesa. ¿Qué es lo que más te afecta ahora: lo que sientes, lo que pasó o lo que viene?", "Te leo, y quiero entenderte mejor. ¿Dirías que lo más difícil es lo que sientes, lo que ocurrió o lo que podría pasar?"]), chips: ["Lo que siento", "Lo que pasó", "Lo que viene", { t: "Prefiero respirar", ir: "relax" }], tema: "abierto", nivel: 1 }; }
      else return { t: R(["No estoy seguro de haberte entendido. ¿Puedes contármelo con otras palabras? También puedo acompañarte con ansiedad, tristeza, enojo, estrés, sueño, soledad o con cómo hablar con la psicóloga.", "Cuéntame un poco más, con calma. ¿Es algo que sientes, algo que pasó o algo que te preocupa?"]), chips: CHIPS_BASE, tema: "abierto", nivel: 1 };
    }
    const tp = TEMAS[mejor], turno = est.tema === mejor ? (est.turnos[mejor] || 0) + 1 : 0; est.tema = mejor; est.turnos[mejor] = turno; est.nivelMax = Math.max(est.nivelMax, nivel);
    const partes = [];
    if (turno === 0) { partes.push(elegir(est, mejor + "v", tp.v)); if (pesado || nivel >= 2) { if (!tp.bueno) partes.push(R(APOYO)); } partes.push(elegir(est, mejor + "p", tp.p)); }
    else if (turno === 1) { partes.push(R(["Gracias por seguir contándome.", "Te leo, y me importa lo que me cuentas.", "Entiendo. Vamos con calma."])); partes.push(elegir(est, mejor + "i", tp.i.concat(GENERALES))); partes.push(elegir(est, mejor + "p", tp.p)); }
    else { partes.push(elegir(est, mejor + "c", CIERRES)); partes.push(elegir(est, mejor + "i", tp.i.concat(GENERALES))); if (!tp.bueno) partes.push("Si esto sigue pesando, hablarlo con la psicóloga o con alguien de confianza puede marcar la diferencia."); }
    let chips = (tp.c || []).slice();
    if (pesado && !tp.grave && turno === 0) { est.esperando = "chequeo"; partes.push("A veces, cuando uno se siente así, vienen pensamientos de no querer seguir o de hacerse daño. Si te ha pasado, puedes decírmelo: no te voy a juzgar."); chips = [{ t: "Sí, he tenido esos pensamientos", ir: null }, { t: "No, solo estoy muy cansado/a", ir: null }, CH_PSI]; }
    return { t: partes.join("\n\n"), chips, tema: mejor, nivel, sos: false };
  }

  /* Conocimiento externo validado (conocimiento.json). Nada entra si no está marcado como "validado" y con quién lo validó. */
  function cargarConocimiento(j) {
    if (!j || j.estado !== "validado" || !String(j.validado_por || "").trim()) return { estado: "no_validado" };
    const lim = (a, n, l) => (Array.isArray(a) ? a : []).filter(x => typeof x === "string").map(x => x.replace(/\s+/g, " ").trim()).filter(x => x.length >= 2 && x.length <= (l || 80)).slice(0, n || 200);
    const rx = fr => fr.map(x => norm(x)).filter(Boolean).map(x => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
    const cuenta = { temas: 0, senales: 0, frases_riesgo: 0, lineas_ayuda: 0 };
    (Array.isArray(j.temas) ? j.temas : []).forEach(t => {
      if (!t || typeof t !== "object") return; const clave = norm(t.tema || "").replace(/ /g, "_").slice(0, 30), sen = lim(t.senales), v = lim(t.validar, 20, 240), p = lim(t.preguntar, 20, 200), i = lim(t.accion, 20, 300); if (!clave || !sen.length) return;
      const nuevo = rx(sen); if (!nuevo) return;
      if (TEMAS[clave]) { const a = TEMAS[clave]; a.f = new RegExp(a.f.source + "|" + nuevo); a.v = a.v.concat(v); a.i = a.i.concat(i); a.p = a.p.concat(p); }
      else { if (!v.length || !i.length) return; TEMAS[clave] = { f: new RegExp(nuevo), pr: 5, v, i, p: p.length ? p : ["¿Quieres contarme un poco más?"], c: [CH_PSI, CH_ESC], grave: !!t.grave }; }
      cuenta.temas++; cuenta.senales += sen.length; });
    const altas = []; (Array.isArray(j.riesgo) ? j.riesgo : []).forEach(r => { if (r && String(r.nivel || "alto").toLowerCase() === "alto") altas.push.apply(altas, lim(r.frases)); });
    if (altas.length && rx(altas)) { CRISIS = new RegExp(CRISIS.source + "|" + rx(altas)); cuenta.frases_riesgo = altas.length; }
    const hoy = new Date().toISOString().slice(0, 10), lineas = [];
    (Array.isArray(j.recursos) ? j.recursos : []).forEach(r => { if (!r || typeof r !== "object") return; const tel = String(r.telefono || "").trim(), ver = String(r.verificado_el || "").trim();
      if (r.nombre && /^[0-9 +()\-]{3,20}$/.test(tel) && /^\d{4}-\d{2}-\d{2}$/.test(ver) && ver <= hoy && lineas.length < 4 && AYUDA.indexOf(tel) < 0) lineas.push("• " + String(r.nombre).slice(0, 60) + ": " + tel + (r.horario ? " (" + String(r.horario).slice(0, 40) + ")" : "")); });
    if (lineas.length) { AYUDA = AYUDA.replace("• Emergencias: 911", lineas.join("\n") + "\n• Emergencias: 911"); cuenta.lineas_ayuda = lineas.length; }
    return { estado: "validado", version: +j.version || 1, aportes: cuenta };
  }
  root.CHARLA = { responder, nuevoEstado, norm, get AYUDA() { return AYUDA; }, TEMAS, CHIPS_BASE, cargarConocimiento, cargarLexico, prepararTexto };
  if (root.document && typeof root.fetch === "function") root.fetch("lexico_mx.json").then(r => r.ok ? r.json() : null).then(j => { if (j) root.CHARLA.infoLexico = cargarLexico(j); }).catch(() => { });
  if (root.document && typeof root.fetch === "function") root.fetch("conocimiento.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(j => { if (j) root.CHARLA.info = cargarConocimiento(j); }).catch(() => { });
})(typeof window !== "undefined" ? window : globalThis);
