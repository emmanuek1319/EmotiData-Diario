"""EmotiData · léxico del español mexicano juvenil.

Reúne cómo escriben y hablan muchos jóvenes en México: modismos, groserías usadas como intensificador, apodos,
abreviaturas de chat, emojis y claves de sarcasmo. Alimenta al motor emocional (emoti_motor.py) y, mediante
exportar_lexico.py, a la charla de apoyo.

IMPORTANTE: este léxico es una recopilación de uso común, NO una investigación validada. Debe revisarlo la psicóloga y
ampliarse con lo que los propios alumnos escriban (la herramienta de «precisión» del panel sirve para encontrar errores).
Formato de cada frase: texto normal (sin importar acentos o mayúsculas); «*» al final = señal fuerte (peso 2);
«~» al final = señal débil (peso 0.6).
"""
import re
import unicodedata


def norm(texto):
    t = unicodedata.normalize("NFD", str(texto).lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return " ".join(re.findall(r"[a-z0-9]+", t))


# ------------------------------------------------------------------ abreviaturas y escritura de chat (palabra ya normalizada)
ABREV = {
    "q": "que", "k": "que", "ke": "que", "xq": "porque", "pq": "porque", "porq": "porque", "xk": "porque", "pk": "porque",
    "xfa": "por favor", "xfavor": "por favor", "pf": "por favor", "pls": "por favor", "plis": "por favor",
    "tb": "tambien", "tmb": "tambien", "tambn": "tambien", "bn": "bien", "bno": "bueno", "toy": "estoy", "stoy": "estoy", "toi": "estoy",
    "estoi": "estoy", "ta": "esta", "sta": "esta", "tas": "estas", "tonces": "entonces", "ntonces": "entonces", "pos": "pues", "pus": "pues",
    "ps": "pues", "ora": "ahora", "orita": "ahorita", "ntp": "no te preocupes", "nmms": "no mames", "nmm": "no mames", "nmames": "no mames",
    "nms": "no manches", "nmanches": "no manches", "ptm": "puta madre", "ptmr": "puta madre", "guey": "wey", "gey": "wey", "wey": "wey",
    "wei": "wey", "wuey": "wey", "nel": "no", "nelson": "no", "nop": "no", "nope": "no", "simon": "si", "sip": "si", "sipi": "si",
    "dnd": "donde", "cmo": "como", "kiero": "quiero", "aki": "aqui", "xq": "porque", "d": "de", "x": "por", "weba": "hueva", "webo": "hueva",
    "weva": "hueva", "hueva": "hueva", "wevon": "huevon", "weyes": "weyes", "mmm": "mm", "tqm": "te quiero mucho", "tqmucho": "te quiero mucho",
    "hdp": "hijo de puta", "ctm": "chinga tu madre", "ni modo": "ni modo",
}
RISA = re.compile(r"^(?:(?:ja|je|ji|jo|ju){2,}h?|a?(?:ja){2,}|(?:js){2,}|(?:ha){2,}h?|xd+|xdd+|lol+|lmao+|kk+|wkwk+)$")

# ------------------------------------------------------------------ emoticonos y emojis (sobre el texto crudo)
EMOTICONOS = [
    (r"(?:>:\(|>:-\(|:@|>\.<|>_<)(?=\s|$|[.,!?])", "Enojo"),
    (r"(?:(?<=\W)|^|(?<=\w))(?::\(|:-\(|:'\(|:'-\(|;\(|;_;|t_t|t\.t|:c|:'c|=\(|:\[|:<|:\|)(?=\s|$|[.,!?])", "Tristeza"),
    (r"(?:(?<=\W)|^|(?<=\w))(?::\)|:-\)|:d|:-d|=d|=\)|:3|<3|\^_\^|:p)(?=\s|$|[.,!?])", "Alegría"),
    (r"(?:(?<=\W)|^|(?<=\w))(?:d:|:o|:-o|o_o)(?=\s|$|[.,!?])", "Miedo"),
]
EMOJI = {
    "Tristeza": "😢😭😞😔😟🙁☹😿😥😓💔🥺",
    "Enojo": "😡🤬😠😤👿💢",
    "Miedo": "😨😱😧🫣",
    "Ansiedad": "😰😬😖",
    "Agotamiento": "😴🥱😪😩😫",
    "Alegría": "😀😃😄😁😆😊🙂☺🥰😍🤩😎🥳🎉❤💖💕😻🤗😌💪✨",
    "Diversión": "😂🤣😹",
}
EMOJI_IRONIA = "🙃😒🙄😑😏🤡"   # tras una frase «positiva» suelen indicar sarcasmo
RE_EMOJI_LISTA = {k: re.compile("[" + v + "]") for k, v in EMOJI.items()}

# ------------------------------------------------------------------ expresiones que NO deben contarse como negación ni como emoción
INTERJECCIONES = {   # se sustituyen por «uy» antes de revisar negaciones
    "no mames": "uy", "no manches": "uy", "no inventes": "uy", "no te creas": "", "no pues": "pues", "ni madres": "no", "no mames que": "uy que",
    "no hay pedo": "todo tranquilo", "no hay problema": "todo tranquilo", "no hay bronca": "todo tranquilo", "no pasa nada": "todo tranquilo",
    "sin broncas": "todo tranquilo", "sin bronca": "todo tranquilo", "no importa": "todo tranquilo",
}
FRASES_A_TOKEN = {"no puedo dejar de pensar": "rumiando", "no paro de pensar": "rumiando", "no dejo de pensar": "rumiando", "no puedo parar de pensar": "rumiando", "no dejo de darle vueltas": "rumiando"}
FILLERS = {"un", "poco", "poquito", "poquita", "medio", "media", "muy", "bien", "re", "super", "algo", "tan", "tantito", "ya", "tambien", "mas", "bastante", "demasiado", "mucho", "mucha", "muchisimo", "tanto", "tanta", "tan", "ni"}
IGNORAR = ("vale la pena", "valio la pena", "por ejemplo", "de nada", "de nada", "a lo mejor", "por si acaso", "gracias a que")
NO_NIEGAN = (("no paro de", "sigo"), ("no dejo de", "sigo"), ("no puedo dejar de", "sigo"), ("no puedo parar de", "sigo"), ("no tengo mas remedio", "toca"))
NEGADORES = {"no", "nunca", "jamas", "ni", "nada", "tampoco", "sin"}
ADVERSATIVAS = {"pero", "aunque", "solo", "nomas", "sino"}
ATENUADORES = {"medio", "algo", "poquito", "poco", "tantito", "tantito", "mas o menos", "ligeramente"}
INTENSIFICADORES = {"muy", "bien", "re", "requete", "super", "hiper", "mega", "demasiado", "tan", "tanto", "mucho", "mucha", "bastante", "retemucho", "super", "ultra", "tremendo", "tremenda"}
# después de «bien» ya NO es intensificador (es «estoy bien»): palabras funcionales
FUNCIONALES = {"y", "pero", "porque", "que", "gracias", "hoy", "ahora", "todo", "en", "con", "de", "a", "la", "el", "los", "las", "un", "una", "por", "para",
               "aunque", "tambien", "si", "no", "ya", "muy", "mi", "mis", "su", "se", "me", "te", "lo", "al", "del", "pues", "mm", "wey", "jaja", "xd", "bueno", "gracia"}

# ------------------------------------------------------------------ léxico por emoción
LEXICO = {
    "Enojo": [
        "no soporto*", "no aguanto*", "me pelee con^", "tuvimos una discusion^", "discutimos^", "tuve una discusion^", "enoj-*", "enfad-*", "furios-*", "irrit-*", "molest-", "fastid-", "frustr-*", "hart-",
        "hasta la madre*", "hasta la madres*", "hasta el gorro*", "me hierve la sangre*", "me saca de quicio*", "me saca de onda~", "me cae mal", "me cae gordo*", "me caes gordo*",
        "me caga*", "me cagan*", "me chinga*", "me encabrona*", "me encabrono*", "encabronado*", "encabronada*", "emputado*", "emputada*", "me emputa*", "me emputo*",
        "me puso de malas*", "ando de malas*", "estoy de malas*", "de malas", "mal humor", "de mal humor", "que fastidio*", "me enoja*", "me enojo", "me enfurece*", "me fastidia", "fastidiado", "fastidiada",
        "no lo soporto*", "no la soporto*", "no los soporto*", "no aguanto a", "me tiene harto*", "me tiene harta*", "me tienen harto*", "me tiene hasta*", "me lleva la chingada*", "me lleva el diablo*",
        "que coraje*", "me dio coraje*", "me da coraje*", "coraje", "rabia", "me da rabia", "me dio rabia", "odio*", "lo odio*", "la odio*", "los odio*", "te odio*", "me harta*", "me hartan*", "me harto",
        "me hartó*", "ya me harto*", "estoy harto*", "estoy harta*", "harto de", "harta de", "me choca*", "me chocan*", "me molesta*", "me molestan*", "molesto", "molesta", "irritado", "irritada", "irritante",
        "pinche~", "pinches~", "maldito~", "maldita~", "malditos~", "culero~", "culera~", "se porto culero*", "se porto gacho", "gandalla~", "hijo de puta*", "hdp*", "chinga tu madre*", "vete a la chingada*", "me vale madre pero~",
        "estoy que me lleva*", "me desespera*", "me desesperan*", "me desespero", "desesperado", "desesperada", "ya me canso", "ya me canse de*", "ya me canso de*", "estoy cansado de que*", "estoy cansada de que*",
        "me tienen hasta*", "no me dejan en paz*", "me trae de malas", "me trae mal", "me trae harto*", "me trae hasta*", "injusto", "injusta", "que injusticia", "abusivo", "abusivos",
        "se pasaron*", "se pasó de lanza*", "se paso de lanza*", "me faltaron al respeto*", "me falto al respeto*", "me gritaron", "me grito", "me regano", "me regañaron", "me regañó",
        "me armaron un drama", "estoy furioso*", "estoy furiosa*", "estoy enojado", "estoy enojada", "ando enojado", "ando enojada", "ando bien enojado", "me tiene al borde~", "me sacan de quicio*",
        "no me sale*", "nada me sale bien*", "todo me sale mal*", "no avanzo", "no avanzo nada", "me estanque", "estancado", "estancada", "frustrado", "frustrada", "frustracion",
    ],
    "Tristeza": [
        "nudo en la garganta*", "se burlaron de mi^", "se burlan de mi^", "se rien de mi^", "se rieron de mi^", "me hacen bullying^", "me hicieron bullying^", "me insultaron^", "me humillaron^", "me discriminan^", "salieron sin mi^", "fueron sin mi^", "se fueron sin mi^", "hicieron plan sin mi^", "me dejo de hablar^", "me dejaron de hablar^", "dejo de hablarme^", "un cero a la izquierda*", "no valgo nada*", "no sirvo para nada*", "soy un estorbo*", "soy un desastre*", "me siento un cero*", "trist-*", "deprim-*", "llor-*", "desanim-*", "melanc-*", "desconsol-*", "abatid-*", "afligid-*",
        "agüitado*", "agüitada*", "aguitado*", "aguitada*", "me agüita*", "me aguita*", "me agüité*", "me aguite*", "bajoneado*", "bajoneada*", "bajon*", "ando bajon*", "me bajonee*", "un bajon*",
        "me siento gacho*", "me siento gacha*", "se siente gacho*", "que gacho*", "esta gacho*", "gacho~", "gacha~", "me siento de la fregada*", "estoy de la fregada*", "estoy fregado*", "estoy fregada*", "de la fregada",
        "me siento mal*", "estoy mal*", "me fue mal", "me siento fatal*", "me siento muy mal*", "estoy hecho mierda*", "estoy hecha mierda*", "me siento hecho mierda*", "estoy destrozado*", "estoy destrozada*",
        "me destrozo*", "estoy roto*", "estoy rota*", "me quiero echar a llorar*", "me dieron ganas de llorar*", "ganas de llorar*", "lloré*", "lloro", "llorando", "me puse a llorar*", "me puse triste*", "me puse mal*",
        "me puse sentimental", "sentimental", "triste*", "tristisimo*", "tristisima*", "tristeza*", "melancolico*", "melancolica*", "melancolia*", "deprimido*", "deprimida*", "depre*", "estoy depre*", "ando depre*",
        "me siento solo*", "me siento sola*", "me siento vacio*", "me siento vacia*", "vacio", "vacia", "me siento ausente*", "ausente~", "me escucho ausente*", "me noto ausente*", "me veo ausente*", "ando ausente*", "estoy ausente*", "me siento desconectado*", "me siento desconectada*", "sin ganas de nada*", "no tengo animo*", "no tengo animos*", "sin animo*", "sin animos*", "no tengo ganas de nada*", "no tengo ganas*", "sin ganas*",
        "desganado*", "desganada*", "apatico*", "apatica*", "apatia*", "me da igual todo*", "nada me emociona*", "nada me motiva*", "nada me hace feliz*", "nada me importa*", "ya nada me importa*", "me vale todo*", "me vale madre todo*",
        "me siento un fracaso*", "soy un fracaso*", "me siento inutil*", "me siento una carga*", "nadie me pela*", "nadie me hace caso*", "nadie me quiere*", "nadie me escribe*", "nadie me busca*", "me dejaron en visto*", "me dejo en visto*",
        "me dejaron en leido*", "me ghostearon*", "me ghosteo*", "me ghosteó*", "me ignoran*", "me ignoro*", "me siento ignorado*", "me siento ignorada*", "me siento excluido*", "me siento excluida*", "me hicieron a un lado*", "me dejaron solo*",
        "me dejaron sola*", "no tengo amigos*", "no tengo con quien*", "me siento aislado*", "me siento aislada*", "me corto mi novio*", "me corto mi novia*", "me boto*", "me bota*", "me dejo mi novio*", "me dejo mi novia*", "me dejo*",
        "me termino*", "terminamos*", "rompimos*", "me puso el cuerno*", "me fue infiel*", "me engano*", "me traiciono*", "se murio*", "murio mi*", "fallecio*", "perdi a mi*", "luto*", "duelo*", "me duele*", "me dolio*", "dolor",
        "extrano a mi*", "me siento perdido~", "me siento perdida~", "no encuentro mi lugar*", "no encajo*", "que mal pedo*", "mal pedo*", "me vale madre la vida*", "me siento mal por*", "no puedo mas con esto*",
        "estoy mal por*", "estoy muy triste*", "estoy bien triste*", "ando triste*", "ando mal*", "ando bien mal*", "dia de la fregada*", "dia de la chingada*", "de la chingada",
    ],
    "Decepción": [
        "decepcion-*", "desilusion-*", "defraud-*",
        "no fuimos seleccionados*", "no me seleccionaron*", "no me eligieron*", "no me escogieron*", "no quede*", "no me aceptaron*", "me rechazaron*", "no me dieron la beca*", "no me dieron el trabajo*", "no me contrataron*",
        "no pase*", "no pase el*", "no pase la*", "no la libre*", "reprobe*", "reprobé*", "reprobo*", "reprobaron*", "me reprobaron*", "reprobada*", "reprobado*", "me tronaron*", "me trono*", "me truenan*", "truene*", "trone*", "tronaron*",
        "me quede fuera*", "perdi la oportunidad*", "perdimos*", "perdi el*", "perdi la*", "ganaron ellos*", "no ganamos*", "quedamos eliminados*", "nos eliminaron*", "me eliminaron*", "no clasificamos*", "no clasifique*",
        "se cancelo*", "me cancelaron*", "cancelaron*", "me quedaron mal*", "me fallaron*", "me fallo*", "me defraudo*", "me defraudaron*", "me decepciono*", "me decepcionaron*", "decepcionado*", "decepcionada*", "decepcion*",
        "desilusion*", "desilusionado*", "desilusionada*", "me desilusione*", "esperaba mas*", "esperaba otra cosa*", "no salio como esperaba*", "no salio como queria*", "no salio como lo esperaba*", "chale*", "que lastima*", "lastima",
        "fracase*", "fracaso", "fracasamos*", "me corrieron*", "me despidieron*", "me dieron las gracias*", "me dejaron fuera*", "no me tomaron en cuenta*", "no me tomaron en cuenta", "no pude entrar*", "no entre a*", "no logre*", "no lo logre*",
        "que fail*", "fail~", "ni modo~", "me quede con las ganas*", "me quede esperando*", "me plantaron*", "me dejo plantado*", "me dejaron plantado*", "me dejo plantada*", "me dejaron plantada*", "esta chafa*", "que chafa*", "chafa~",
    ],
    "Miedo": [
        "asust-*", "espant-*", "aterr-*", "pavor-*", "panic-*", "susto*",
        "me espante*", "me espanto*", "me espantaron*", "me asuste*", "me asusto*", "me asusta*", "me asustaron*", "me da miedo*", "me dio miedo*", "me dan miedo*", "me da cosita*", "me dio cosita*", "me cague de miedo*", "cagado de miedo*",
        "cagada de miedo*", "estoy cagado*", "estoy cagada*", "me dio panico*", "me da pavor*", "pavor*", "me hizo temblar*", "me tiemblan las piernas*", "se me paro el corazon*", "casi me da un infarto*", "me dio un infarto*", "me dio el patatus*",
        "me puse palido*", "se me helo la sangre*", "escalofrio~", "me dio escalofrio*", "terror*", "terrorifico*", "me aterra*", "aterrado*", "aterrada*", "temo~", "temeroso~", "me intimida~", "intimidado~", "paranoico~", "me siguieron*", "me estan siguiendo*",
        "me siento inseguro*", "me siento insegura*", "me asaltaron*", "me asalto*", "me amenazaron*", "me amenazo*", "balacera*", "hubo una balacera*", "sentimos el temblor*", "temblor~", "sismo~", "miedo*", "tengo miedo*", "estoy asustado*", "estoy asustada*",
        "me da susto*", "me dio susto*", "que susto*", "que miedo*", "me espanta*",
    ],
    "Ansiedad": [
        "nudo en el estomago*", "sin dinero^", "no tengo dinero^", "no me alcanza para^", "no se como pagar^", "como pagar^", "deuda^", "deudas^", "estoy endeudado^", "estoy endeudada^", "no pude concentrarme^", "no puedo concentrarme^", "no me puedo concentrar^", "mariposas en el estomago~", "ansios-*", "ansied-*", "estres-*", "nervios-*", "angusti-*", "agobi-*", "preocup-*", "inquiet-",
        "estresadisimo*", "estresadisima*", "estoy estresado*", "estoy estresada*", "ando estresado*", "ando estresada*", "me estreso*", "me estresa*", "me estresan*", "me agobia*", "estoy agobiado*", "estoy agobiada*", "me agobio*",
        "estoy de nervios*", "ando de nervios*", "me traigo los nervios*", "nervios*", "manojo de nervios*", "nervios de punta*", "me sudan las manos*", "se me sale el corazon*", "el corazon se me sale*", "corazon a mil*", "corazon acelerado*", "me late rapido el corazon*", "late el corazon*", "me late muy fuerte el corazon*",
        "taquicardia*", "me falta el aire*", "no puedo respirar*", "me siento ahogado*", "me siento ahogada*", "me ahogo*", "ataque de panico*", "ataque de ansiedad*", "crisis de ansiedad*", "me dio un ataque*", "sobrepensando*", "overthinking*",
        "rumiando*", "no puedo dejar de pensar*", "se me viene todo encima*", "se me junto todo*", "se me juntaron las tareas*", "se me junto la chamba*", "se me junto la tarea*", "me ahoga la tarea*", "tengo mil cosas*", "tengo muchas cosas pendientes*",
        "demasiadas cosas*", "no me da tiempo*", "no me alcanza el tiempo*", "ando con el tiempo encima*", "a contrarreloj*", "no se como le voy a hacer*", "como le voy a hacer*", "que voy a hacer*", "me preocupa*", "me preocupan*",
        "me tiene preocupado*", "me tiene preocupada*", "preocupadisimo*", "ando preocupado*", "ando preocupada*", "ando nervioso*", "ando nerviosa*", "ando ansioso*", "ando ansiosa*", "ando acelerado~", "al limite*", "estoy al limite*", "me rebasa*", "me rebaso*",
        "me quede en blanco*", "me puse nervioso*", "me puse nerviosa*", "me da ansiedad*", "me dio ansiedad*", "me da nervios*", "me dan nervios*", "bronca~", "tengo broncas*", "me meti en una bronca*", "estoy en problemas*", "me urge~",
        "tengo examen*", "mañana tengo examen*", "manana tengo examen*", "tengo exposicion*", "me da estres*", "me dio estres*", "puro estres*", "estres*", "preocupado", "preocupada", "estoy preocupado*", "estoy preocupada*",
    ],
    "Agotamiento": [
        "solo queria dormir^", "solo quiero dormir^", "quiero dormir todo el dia^", "durmiendo muy poco*", "durmiendo poco*", "dormi poco*", "ya no rindo*", "no rindo*", "reventad-*", "cansad-*", "cansanc-*", "agot-*", "fatig-*", "exhaust-*", "desvel-*",
        "cansadisimo*", "cansadisima*", "estoy cansado*", "estoy cansada*", "ando cansado*", "ando cansada*", "estoy agotado*", "estoy agotada*", "agotado*", "agotada*", "agotamiento*", "estoy muerto de cansancio*", "muerto de sueno*", "muerto de cansancio*",
        "me muero de sueno*", "me muero de cansancio*", "estoy muerto*", "estoy muerta*", "estoy hecho polvo*", "estoy hecha polvo*", "hecho polvo*", "hecha polvo*", "hecho pedazos*", "estoy reventado*", "estoy reventada*", "estoy fundido*", "estoy fundida*",
        "estoy quemado*", "estoy quemada*", "burnout*", "estoy fatigado*", "fatiga*", "sin energia*", "no tengo energia*", "sin fuerzas*", "no tengo fuerzas*", "no me quedan fuerzas*", "me falta energia*", "me siento drenado*", "me siento drenada*", "drenado*", "drenada*",
        "estoy molido*", "estoy molida*", "molido*", "molida*", "estoy deshecho*", "estoy deshecha*", "sin pila*", "ando sin pila*", "ando bajo de pilas*", "se me acabo la pila*", "ya no puedo mas*", "ya no puedo*", "no doy mas*", "no puedo mas*",
        "ya no doy*", "llevo dias sin dormir*", "no he dormido*", "no dormi*", "desvelado*", "desvelada*", "desvelo*", "me desvele*", "trasnoche*", "insomnio*", "no puedo dormir*", "no pude dormir*", "tengo sueno*", "me estoy cayendo de sueno*",
        "cansancio*", "cansado de todo*", "cansada de todo*", "saturado*", "saturada*", "me sature*", "estoy rebasado*", "estoy rebasada*", "no tengo ni para*", "agobiado de trabajo*", "estoy cansado*", "cansado~", "cansada~",
        "hasta el cuello*", "estoy hasta el cuello*", "me siento sin pila*", "me arrastro*", "arrastrando*", "ya no aguanto*",
    ],
    "Aburrimiento": [
        "que hueva*", "me da hueva*", "hueva*", "tengo hueva*", "me da flojera*", "flojera*", "que flojera*", "huevon~", "me aburro*", "que aburrido*", "aburridisimo*", "aburridisima*", "no tengo nada que hacer*", "no hay nada que hacer*",
        "nada que hacer*", "me la paso sin hacer nada*", "no hice nada*", "no hago nada*", "perdi el dia*", "perdi el dia entero*", "no avance en nada*", "procrastine*", "procrastino*", "procrastinando*", "procrastinar*", "procrastinacion*",
        "no supe que hacer*", "no se que hacer en casa*", "no tengo ganas de hacer nada*", "me da igual~", "me da lo mismo~", "me vale madre*", "me vale madres*", "me vale~", "me importa poco~", "equis~", "meh*", "tedio*", "que tedio*",
        "todo es igual*", "monotonia*", "rutina~", "aburrido*", "aburrida*",
    ],
    "Incomodidad": [
        "pena me dio*", "que pena me dio*", "me daba pena*", "me da pena*", "me dio pena*", "me da verguenza*", "me dio verguenza*", "me avergüenzo*", "me averguenzo*", "me averguence*", "que oso*", "hice el oso*", "hice un oso*", "quede en ridiculo*", "me puse rojo*", "me puse roja*", "me sonroje*",
        "que pena contigo*", "me siento culpable*", "me siento mal por*", "me remuerde*", "remordimiento*", "me arrepiento*", "arrepentido*", "arrepentida*", "no debi*", "la regue*", "la cague*", "la fregue*", "meti la pata*", "meti las patas*",
        "me equivoque*", "me siento incomodo*", "me siento incomoda*", "incomodo*", "incomoda*", "me incomoda*", "me da cringe*", "cringe*", "pena ajena*", "me da pena ajena*", "culpa*", "culpable*", "verguenza*",
    ],
    "Rechazo": [
        "que asco*", "me da asco*", "me dio asco*", "asqueroso*", "asquerosa*", "me repugna*", "repugnante*", "me da repelus*", "me da grima*",
    ],
    "Envidia": [
        "me da envidia*", "envidia*", "celos*", "celoso*", "celosa*", "estoy celoso*", "estoy celosa*", "por que a el si y a mi no*", "por que a ella si y a mi no*", "a el si y a mi no*", "a ella si y a mi no*", "me caga que le vaya mejor*",
        "todos tienen*", "todos van mejor que yo*", "me comparo*", "me estoy comparando*",
    ],
    "Confusión": [
        "no se que hacer*", "no supe que hacer*", "no se que onda*", "no se por donde empezar*", "no entiendo*", "no le entiendo*", "no entendi*", "no entiendo nada*", "me perdi*", "estoy perdido*", "estoy perdida*", "me hice bolas*", "se me hizo bolas*",
        "estoy hecho bolas*", "estoy hecha bolas*", "estoy en blanco*", "ando confundido*", "ando confundida*", "estoy confundido*", "estoy confundida*", "no tengo idea*", "ando como pollo sin cabeza*", "no se que pensar*", "no se que sentir*", "me confunde*",
        "estoy bien confundido*", "no se ni que onda*", "no se si*", "no se que estudiar*", "no se que hacer con mi vida*", "me siento perdido*",
    ],
    "Nostalgia": [
        "extrane*", "extranaba*", "extranamos*", "extranar*", "te extrano*", "lo extrano*", "la extrano*", "los extrano*", "extrano*", "extranando*", "como extrano*", "me dio nostalgia*", "nostalgia*", "nostalgico*", "nostalgica*", "los viejos tiempos*", "aquellos tiempos*", "me acorde de*", "me acuerdo de*",
        "se me antoja volver*", "recorde*", "recordando*", "tiempos mejores*",
    ],
    "Impacto": [
        "que fuerte*", "me dejo en shock*", "me quede en shock*", "me quede helado*", "me quede helada*", "no lo puedo creer~", "no puede ser~", "me dejo helado*", "estoy en shock*", "me cayo de sorpresa*", "me impacto*", "estoy impactado*", "estoy impactada*", "que horror*",
    ],
    "Asombro": [
        "piel chinita*", "se me puso la piel chinita*", "me dejo con la boca abierta*", "no lo puedo creer pero*", "increible~", "que increible*", "me sorprendio*", "me sorprendió*", "asombroso*", "me dejo sorprendido*", "wow~",
    ],
    "Alivio": [
        "por fin*", "al fin*", "ya acabo*", "ya termino*", "ya termine*", "que alivio*", "me quite un peso de encima*", "me quite un peso*", "descanse*", "ya paso el examen*", "ya paso lo peor*", "la libre*", "me salve*", "me zafe*", "ya estuvo~", "uf~", "ufff~",
        "sobrevivi*", "sobrevivi al*", "gracias a dios ya*", "gracias a dios*", "ya me siento mejor*", "me siento mejor*", "me senti mejor*", "ya paso*", "respiro*", "ya no me duele*", "ya me siento tranquilo*", "ya puedo respirar*", "ya acabe*", "ya entregue*", "ya entregué*",
    ],
    "Calma": [
        "tranqui*", "tranquilo*", "tranquila*", "tranquilidad*", "relajado*", "relajada*", "relax*", "estoy en paz*", "me siento en paz*", "paz mental*", "me siento ligero*", "me siento ligera*", "chill*", "estoy chill*", "todo tranquilo*", "todo bien y tranquilo*",
        "en calma*", "sereno*", "serena*", "con calma~", "sin estres*", "sin prisas*", "sin presion*",
    ],
    "Satisfacción": [
        "felicit-*", "meti el gol^", "meti un gol^", "campeones^", "gano mi equipo^", "me senti bien*", "me senti muy bien*", "lo logre*", "lo logramos*", "lo hice*", "cumpli*", "meta cumplida*", "aprobe*", "aprobé*", "pase el*", "pase la*", "pase mi*", "pase todas*", "pase todo*", "me titule*", "termine mi*", "termine la*", "me dieron la beca*", "me contrataron*", "me eligieron*", "me aceptaron*", "me seleccionaron*",
        "fuimos seleccionados*", "nos seleccionaron*", "quede en*", "quedamos en*", "gane*", "ganamos*", "ganamos el*", "me ascendieron*", "me felicitaron*", "felicidades*", "orgulloso*", "orgullosa*", "estoy orgulloso*", "estoy orgullosa*", "estoy satisfecho*", "estoy satisfecha*",
        "me salio bien*", "me salio todo bien*", "me salio chido*", "salio bien*", "salio chido*", "me fue bien*", "me fue super bien*", "me fue muy bien*", "me fue chido*", "me fue de pelos*", "sí se pudo*", "si se pudo*", "echo*",
    ],
    "Alegría": [
        "feliz*", "happy*", "rebien*", "requetebien*", "retebien*", "felices*", "content-*", "alegr-*", "encant-*", "fascin-*",
        "chido*", "chida*", "chidisimo*", "chidisima*", "esta chido*", "estuvo chido*", "bien chido*", "que chido*", "que padre*", "esta padre*", "estuvo padre*", "muy padre*", "bien padre*", "super padre*", "padrisimo*", "padrisima*", "re padre*",
        "chingon*", "chingona*", "esta chingon*", "que chingon*", "a toda madre*", "a todo dar*", "de pelos*", "de poca madre*", "de lujo*", "me encanto*", "me encanta*", "me fascina*", "me fascino*", "estoy feliz*", "que bien*", "que bueno*", "felicidad*", "que felicidad*", "felices*", "felicisimo*", "felicisima*", "contentisimo*", "contentisima*",
        "estoy contento*", "estoy contenta*", "a gusto*", "estoy a gusto*", "me siento a gusto*", "me siento bien*", "me siento increible*", "me siento super bien*", "estoy de buenas*", "ando de buenas*", "ando feliz*", "ando contento*", "ando contenta*", "ando bien feliz*",
        "me la pase chido*", "me la pase increible*", "me la pase muy bien*", "la pase bien*", "la pase genial*", "me la pase de lujo*", "estuvo bueno*", "estuvo de pelos*", "que buena onda*", "buena onda*", "buena vibra*", "que gusto*", "me da gusto*", "me dio gusto*", "me dio mucho gusto*",
        "todo me sale bien*", "que bonito dia*", "estoy a todo dar*", "me siento genial*", "estoy bien feliz*", "estoy bien contento*", "estoy bien contenta*", "que suerte*", "me fue de lujo*",
    ],
    "Entusiasmo": [
        "emocion-*", "entusias-*",
        "estoy emocionado*", "estoy emocionada*", "emocionadisimo*", "emocionadisima*", "estoy muy emocionado*", "estoy super emocionado*", "ya quiero que sea*", "no puedo esperar*", "me emociona*", "me emociono*", "estoy on fire*", "estoy que ardo~", "que emocion*", "que emocionante*",
        "me emociona mucho*", "estoy ansioso por*", "ando emocionado*", "ando emocionada*", "con muchas ganas*", "tengo muchas ganas*", "me muero de ganas*", "me muero de ganas de*", "estoy ansiosa por*",
    ],
    "Diversión": [
        "me divertí*", "me diverti*", "me rei*", "me reí*", "me mori de risa*", "me muero de risa*", "me muero de la risa*", "que risa*", "estuvo divertido*", "me la pase de risa*", "me la pase bien chido*", "estuvo hilarante*", "no pare de reir*", "me dio risa*", "carcajadas*", "me parti de risa*",
    ],
    "Motivación": [
        "con todo*", "le echo ganas*", "le voy a echar ganas*", "echarle ganas*", "vamos con todo*", "a darle*", "me puse las pilas*", "ponerme las pilas*", "ando motivado*", "ando motivada*", "estoy motivado*", "estoy motivada*", "ando con todo*", "estoy enfocado*", "estoy enfocada*",
        "me siento con energia*", "me siento motivado*", "me siento motivada*", "voy a lograrlo*", "si se puede*", "ya me puse a estudiar*", "estoy con ganas*", "con ganas de*",
    ],
    "Afecto": [
        "te quiero*", "te quiero mucho*", "te amo*", "mi vida*", "me cae bien*", "me cae muy bien*", "me cae chido*", "me enamore*", "ando enamorado*", "ando enamorada*", "estoy enamorado*", "estoy enamorada*", "enamoradisimo*", "mi crush~", "me gusta alguien*", "me gusta mucho*",
        "quiero mucho a*", "aprecio mucho*", "mi persona favorita*", "lo quiero mucho*", "la quiero mucho*", "los quiero mucho*", "te aprecio*", "me siento querido*", "me siento querida*", "me siento acompanado*", "me siento acompanada*",
    ],
    "Ilusión": [
        "me ilusiona*", "estoy ilusionado*", "estoy ilusionada*", "tengo una cita*", "tengo cita con*", "ando con alguien*", "mi novio me*", "mi novia me*", "ando en el romance*", "me invito a salir*", "me pidio que fuera su novia*", "me pidio ser su novio*", "tengo muchas ilusiones*", "ando ilusionado*", "ando ilusionada*",
    ],
    "Gratitud": [
        "agradec-*", "agradezc-*",
        "agradezco*", "estoy agradecido*", "estoy agradecida*", "bendecido*", "bendecida*", "tengo suerte*", "gracias por todo*", "gracias a ti*", "me siento afortunado*", "me siento afortunada*", "agradecido*", "agradecida*",
    ],
    "Interés": [
        "me interesa*", "me llama la atencion*", "quiero aprender*", "estoy aprendiendo*", "me late la idea*", "me late mucho*", "me late el plan*", "me late ir*", "me late hacerlo*", "me da curiosidad*", "tengo curiosidad*",
    ],
}

# ------------------------------------------------------------------ sarcasmo
POSITIVAS_IRONICAS = [
    "que increible", "increible", "que espectacular", "espectacular", "que fantastico", "que dicha", "que lujo",  # frases «alegres» que, junto a una situación mala, suelen ser ironía
    "que padre", "que chido", "que bien", "que bonito", "que maravilla", "que genial", "que emocion", "que felicidad", "que alegria", "que lindo", "que amable", "que divertido", "que rico", "que suerte", "que buena idea",
    "excelente", "perfecto", "genial", "maravilloso", "fantastico", "lo maximo", "super", "de lujo", "justo lo que necesitaba", "me encanta", "me encanto", "me fascina", "amo", "adoro", "felicidades a mi", "gracias por nada",
    "yupi", "yupii", "yuju", "bravo", "aplausos", "pues que bueno", "pues que bien", "que bueno", "me muero de felicidad", "soy muy feliz", "estoy feliz", "estoy super feliz", "estoy bien feliz", "estoy encantado", "estoy encantada",
    "como me gusta", "lo mejor del dia", "dia perfecto", "que dia tan bonito", "que dia tan padre", "ay que padre", "ay que bonito", "ay que bien", "pues felicidades", "ya merito", "me hace muy feliz", "como amo", "me emociona tanto",
]
MARCAS_SARCASMO = ["ay si", "sarcasmo", "ironia", "ironico", "irónico", "obvio no", "ni de chiste", "claro que no", "si claro", "si como no", "como no", "ajá", "aja", "ya ni modo", "que suerte la mia", "mi suerte", "como siempre", "pues ni modo"]
CLAVES_NEGATIVAS = [  # (frase, peso, categoría): categoría decide qué emoción real se esconde detrás
    ("reprob-", 1.5, "fracaso"), ("me tronaron", 1.5, "fracaso"), ("me trono", 1.5, "fracaso"), ("no pase", 1.2, "fracaso"), ("no me aceptaron", 1.5, "fracaso"), ("me rechazaron", 1.5, "fracaso"),
    ("me corrieron", 1.5, "fracaso"), ("me despidieron", 1.5, "fracaso"), ("perdi", 1.0, "fracaso"), ("perdimos", 1.0, "fracaso"), ("no fuimos seleccionados", 1.5, "fracaso"), ("no me dieron", 1.2, "fracaso"), ("me cancelaron", 1.2, "fracaso"),
    ("me terminaron", 1.5, "social"), ("me dejaron", 1.0, "social"), ("me dejo", 0.8, "social"), ("me cortó", 1.5, "social"), ("me corto", 1.2, "social"), ("me botó", 1.5, "social"), ("me ignoran", 1.5, "social"), ("me ignoro", 1.5, "social"), ("nadie me", 1.2, "social"),
    ("me dejaron en visto", 1.5, "social"), ("me ignoren", 1.5, "social"), ("me ignore", 1.5, "social"), ("me ignoraron", 1.5, "social"), ("me ignora", 1.5, "social"), ("me dejen en visto", 1.5, "social"), ("me hagan a un lado", 1.5, "social"), ("me traten asi", 1.2, "social"), ("me dejo en visto", 1.5, "social"), ("plantado", 1.5, "social"), ("plantada", 1.5, "social"), ("me plantaron", 1.5, "social"), ("me dejaron solo", 1.5, "social"), ("me dejaron sola", 1.5, "social"),
    ("sin internet", 1.5, "molestia"), ("sin luz", 1.5, "molestia"), ("sin agua", 1.5, "molestia"), ("se cayo el internet", 1.5, "molestia"), ("se fue la luz", 1.5, "molestia"), ("no hay internet", 1.5, "molestia"), ("no funciona", 1.2, "molestia"),
    ("descompu-", 1.5, "molestia"), ("cancel-", 1.2, "fracaso"), ("ignor-", 1.5, "social"), ("regan-", 1.2, "molestia"), ("se trabo", 1.2, "molestia"), ("se congelo", 1.2, "molestia"), ("se me borro", 1.5, "molestia"), ("se me perdio", 1.2, "molestia"), ("trafico", 1.0, "molestia"), ("lunes", 0.8, "molestia"),
    ("tarea", 0.7, "molestia"), ("tareas", 0.7, "molestia"), ("examen", 0.7, "molestia"), ("madrugar", 1.2, "molestia"), ("me regañaron", 1.2, "molestia"), ("me regano", 1.2, "molestia"), ("me gritaron", 1.2, "molestia"), ("me castigaron", 1.2, "molestia"),
    ("otra vez", 0.5, "molestia"), ("se me acabo", 1.2, "molestia"), ("no trabaja", 1.2, "molestia"), ("no ayuda", 1.2, "molestia"), ("no hizo nada", 1.2, "molestia"), ("flojo", 1.2, "molestia"), ("flojos", 1.2, "molestia"), ("7 am", 0.9, "molestia"), ("6 am", 0.9, "molestia"), ("a las 7", 0.7, "molestia"), ("reunion", 0.5, "molestia"), ("se me olvido", 1.2, "molestia"), ("se me olvidaron", 1.2, "molestia"), ("de nuevo", 0.5, "molestia"), ("nuevamente", 0.5, "molestia"), ("llegue tarde", 1.2, "molestia"), ("me quede sin bateria", 1.5, "molestia"), ("se me acabo la bateria", 1.5, "molestia"), ("me enferme", 1.2, "molestia"),
    ("estoy enfermo", 0.6, "molestia"), ("estoy enferma", 0.6, "molestia"), ("me duele", 0.5, "molestia"), ("llueve", 0.6, "molestia"), ("me mojé", 1.0, "molestia"), ("me moje", 1.0, "molestia"), ("pinche", 0.8, "molestia"), ("trabajo en equipo", 0.7, "molestia"),
    ("me estresa", 1.2, "molestia"), ("estresado", 0.5, "molestia"), ("estresada", 0.5, "molestia"), ("cansado", 0.5, "molestia"), ("cansada", 0.5, "molestia"), ("no dormi", 1.2, "molestia"), ("no he dormido", 1.2, "molestia"), ("me equivoque", 1.0, "fracaso"),
]
NEGATIVA_A_EMOCION = {"fracaso": "Decepción", "social": "Tristeza", "molestia": "Enojo"}

# ------------------------------------------------------------------ riesgo (se SUMA a las frases que ya tiene emoti_motor)
RIESGO_EXTRA = [
    "quisiera no despertar", "ojala no despertar", "dormir y no despertar", "dormir para siempre", "mejor me muero", "ojala me muriera", "no quiero seguir viviendo", "ya no quiero seguir viviendo",
    "ya no quiero seguir aqui", "no quiero seguir aqui", "me quiero quitar la vida", "me voy a quitar la vida", "me voy a aventar del", "me quiero aventar del", "aventarme del puente", "aventarme de un edificio",
    "tirarme del puente", "me quiero cortar las venas", "me corto los brazos", "cortarme los brazos", "cortarme las venas", "me hago dano", "me autolesiono", "autolesion", "no vale la pena seguir viviendo",
    "nadie me va a extranar", "nadie me extranaria", "estarian mejor sin mi", "seria mejor si no estuviera", "quiero acabar con todo", "me quiero ir para siempre", "ya no quiero estar en este mundo",
    "quiero dejar de existir", "quisiera dejar de existir", "soy una carga para todos", "soy una carga para mi", "soy una carga", "no le encuentro sentido a seguir", "no le veo sentido a la vida", "no le veo sentido a seguir", "mejor ya no estar", "no tiene sentido seguir viviendo", "no tiene sentido vivir", "sentido a seguir viviendo", "mejor ya no estuviera", "ya no estuviera aqui", "mejor no estuviera aqui", "ojala no existiera", "quisiera desaparecer del mundo", "quiero desaparecer del mundo", "quiero desaparecer para siempre",
]
# Exageraciones muy mexicanas que NO son riesgo: «me quiero morir de la pena», «me muero de risa»…
HIPERBOLE = re.compile(r"\b(?:me quiero morir|quiero morirme|me muero|me voy a morir|me mori|me matan|me mato) de (?:la |el |un |una |puro |pura )?"
                       r"(?:risa|pena|verguenza|hambre|sueno|flojera|calor|frio|ganas|cansancio|aburrimiento|envidia|celos|curiosidad|emocion|gusto|felicidad|nervios|miedo|hueva|oso)\b"
                       r"|\b(?:me quiero|quisiera|quiero) desaparecer de (?:la |el )?(?:pena|verguenza|oso)\b")

# ------------------------------------------------------------------ respuestas de las emociones nuevas
RESPUESTAS_NUEVAS = {
    "Decepción": "Duele cuando algo en lo que pusiste esfuerzo no sale como esperabas. Date un momento para sentirlo: esto no define lo que vales y todavía hay otras oportunidades.",
    "Agotamiento": "Se nota que vienes cargando mucho. Descansar no es perder el tiempo: si puedes, haz una pausa corta hoy y deja una sola prioridad para mañana.",
}
RESP_SARCASMO = ("Noto un poco de ironía en tu mensaje. Si algo te está molestando de verdad, aquí puedes decirlo sin filtro: "
                 "no hace falta que suene bonito para que valga la pena registrarlo.")


def compilar(catalogo_nombres):
    """Convierte el léxico en ({primer_token: [(tokens, emocion, peso)]}, {tres_letras: [(raiz, emocion, peso)]})
    solo para emociones que existen en el catálogo. Las frases que terminan en «-» son raíces (enoj- reconoce enojo, enojé, enojado…)."""
    idx, raices = {}, {}
    for emo, frases in LEXICO.items():
        if emo not in catalogo_nombres:
            continue
        for f in frases:
            peso = 2.0 if f.endswith("*") else (1.5 if f.endswith("^") else (0.6 if f.endswith("~") else 1.0))
            base = f.rstrip("*~^")
            tokens = norm(base).split()
            if not tokens:
                continue
            if base.endswith("-") and len(tokens) == 1 and len(tokens[0]) >= 3:
                raices.setdefault(tokens[0][:3], []).append((tokens[0], emo, peso))
            else:
                idx.setdefault(tokens[0], []).append((tuple(tokens), emo, peso))
    return idx, raices


REGLAS = [  # (patrón sobre el texto normalizado, emoción, peso)
    (r"\besper(?:aba|abamos|e|amos)\b.*\bpero (?:no|al final no|resulta que no)\b", "Decepción", 2.0),
    (r"\bquer(?:ia|iamos)\b.*\bpero no\b", "Decepción", 1.5),
    (r"\bno (?:me |nos )?(?:invitaron|tomaron en cuenta|contestaron|respondieron|escribieron|hablaron|pelaron|dejaron entrar|dejaron participar)\b", "Tristeza", 1.5),
    (r"\b(?:murio|fallecio|murieron|fallecieron)\b", "Tristeza", 2.0),
    (r"\b(?:termine|terminamos|rompi|rompimos) con (?:mi|el|la|mis) ", "Tristeza", 2.0),
    (r"\bno (?:alcance|alcanzamos) (?:lugar|cupo|beca|plaza|el puntaje|puntos|a entrar)\b", "Decepción", 2.0),
    (r"\bno (?:pasamos|pasaron|logramos|lograron|clasificamos|ganamos)\b", "Decepción", 2.0),
    (r"\bme (?:dijo|dijeron|contesto|contestaron|respondio|respondieron) que si\b", "Alegría", 2.0),
    (r"\b(?:mi equipo|el equipo|mi seleccion|mi equipo de \w+) perdio\b", "Decepción", 1.5),
    (r"\bsaque (?:un )?(?:diez|10|nueve|9|ocho|8)\b", "Satisfacción", 2.0),
    (r"\bnadie (?:me )?(?:contesta|responde|escribe|habla|invita|busca|pela|hizo caso|hace caso)\b", "Tristeza", 1.5),
]
