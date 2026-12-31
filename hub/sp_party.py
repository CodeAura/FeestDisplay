"""Party games on the Hub. Guests take part from their phone (the hub's guest page, /gast); the screens show it.

  * Skip votes: enough guests tap Skip and the song is skipped.
  * "Raad het nummer": title and cover stay hidden for a while; guests guess, the fastest get the most points.
  * "Stem het volgende nummer": three songs from a playlist; the winner goes into the queue before this song ends.
  * "Raad het jaar": guests guess the year the song came out; the closer, the more points.
  * "Snelle ronde": 10 seconds into a song the guests get a buzzer; the first says the title out loud and the host
    says right (points) or wrong (the buzzer opens again for the others).
  * Muziekbingo: every guest gets a 4x4 card of titles from a playlist; played songs are marked; a full line wins.
  * "Ik heb nog nooit…": the host asks a question; guests tap "Wel gedaan" or "Nog nooit"; the screens show how many
    did it. A name only shows when that guest says so.
  * PubQuiz: a general-knowledge question with four options; guests tap one, and when the time is up the screens
    show the right answer and who picked what. A question of the host's own is open: guests type, nothing is checked.
  * Rad van fortuin: guests who signed up are names on a wheel, with a ring of outcomes inside ("Drink 2", "Deel 3 uit",
    "Maak een regel"); the host spins, the screens show both rings landing. A rule the guest makes stays on the screens.
  * "Waarheid of durven": guests who signed up for it are picked at random; they choose truth or dare on their phone
    and the screens show the question or the dare. The host says done (points) or skipped.
  * Berichten: guests send a short message (and a photo); the host approves it, or not when that is off; the screens
    show it above the lyrics, one every 10 seconds. Photos also go in the evening's photo album (/album).
  * Verzoeknummers: guests search a song and ask for it; the host approves it and the Hub puts it in the queue.
    In DJ Mode they go to the DJ page (/dj): guests vote for each other's requests there, and can write to the DJ.
  * The evening's scoreboard: the points of every game together, with a winner at the end of the party.

No packages: plain Python, state in memory (scores live until the hub stops or you start a new party).
"""
import difflib
import math
import random
import re
import secrets
import time
import unicodedata

import sp_bar
import sp_guests
import sp_hosts
import sp_pijl
import sp_pilot
import sp_race
import sp_rules
import sp_wish

QUIZ_GUESS_S = 15      # title, cover and lyrics stay hidden this long after a song starts
QUIZ_REVEAL_S = 8      # then the answer and the top 5, this long
MAX_TRIES = 3          # wrong guesses per round per phone

MSG_SHOW_S = 10        # a message stays on the screens this long, then the next one
MSG_MAX = 80           # characters
REQ_EVERY_S = 30       # one song request per phone per this many seconds
REQ_AGAIN_S = 5400     # approved by itself: not a song that played in the last hour and a half
REQ_LONG_S = 600       # ... or that lasts longer than this
REQ_WAIT_MAX = 3       # ... and at most this many waiting for the host
WISH_SHOW = 12         # DJ Mode: the requests of everyone a guest sees (and votes for)
DJ_MSG_MAX = 200       # characters in a message from the DJ to the host
NOTES_MAX = 50         # messages kept for the DJ page
REQ_KEEP = 200         # requests kept (so guests see what became of theirs)
MSG_EVERY_S = 30       # one message per phone per this many seconds
MSG_PENDING_MAX = 30   # waiting for the host; older ones drop off

NEXT_OPTIONS = 3       # "Stem het volgende nummer": this many songs to choose from
NEXT_VOTE_S = 15       # how long guests can vote, on the whole screen; then the winner goes into the queue
NEXT_WAIT_S = 6        # the new song has its own entrance first
NEXT_INTRO_S = 2.5     # and so has the vote: the title comes in large, then the 15 seconds run
NEXT_QUEUE_LEFT_S = 25  # a short song: the vote closes at the latest when this much of it is left
NEXT_POINTS = 10       # for every guest who voted for the winner

YEAR_GUESS_S = 20      # "Raad het jaar": guessing this long after a song starts
YEAR_REVEAL_S = 8      # then the year and who was closest
YEAR_POINTS = 100      # the right year; 10 less for every year off

BUZZ_AFTER_S = 10      # "Snelle ronde": the buzzer opens this long after a song starts
BUZZ_OPEN_S = 30       # then it stays open this long; nobody right: the title comes into view
BUZZ_POINTS = 50       # the host says the title was right
BUZZ_SHOW_S = 6        # "Goed!" on the screens
BUZZ_TYPE_S = 15      # "Ik speel mee": the first one types the title within this time

BINGO_SIZE = 4         # a 4 x 4 card
BINGO_POINTS = (150, 100, 50)   # first, second, the rest
BINGO_SHOW_S = 12      # "BINGO! <name>" on the screens

WINNER_SHOW_S = 30     # "Winnaar van de avond" on the screens

NOOIT_ANSWER_S = 20    # "Ik heb nog nooit…": answering this long after the host asks
NOOIT_SHOW_S = 15      # then the percentage on the screens, this long
NOOIT_MIN = 3          # fewer answers than this: no percentage (it would say who did what)
NOOIT_MAX = 120        # characters in a question the host types

TRIVIA_ANSWER_S = 30   # Trivia: answering this long after the question comes up
TRIVIA_SHOW_S = 20     # then everyone's answers on the screens, this long
TRIVIA_MAX = 120       # characters in a question the host types
TRIVIA_ANSWER_MAX = 40   # characters in a guest's answer
TRIVIA_POINTS = 25     # a right answer to a multiple-choice PubQuiz question
TRIVIA_OWN_MAX = 100   # the host's own PubQuiz questions, kept with the Hub's settings

WOD_CHOOSE_S = 30      # "Waarheid of durven": the guest picked has this long to choose
WOD_DO_S = 120         # then the question or dare stays this long, unless the host says done or skipped
WOD_POINTS = 25        # the host says it was done
WOD_SHOW_S = 6         # "Gedaan!" on the screens
WOD_OWN_MAX = 100      # the host's own questions and dares, kept with the Hub's settings
WOD_OWN_LEN = 140      # characters in one

TEK_CHOOSE_S = 25      # "Tekenen en raden": the guest picked has this long to choose one of three words
TEK_DRAW_S = 80        # then drawing and guessing
TEK_SHOW_S = 9         # the word, the drawing and who had it on the screens
TEK_W, TEK_H = 1000, 750   # the paper: whole numbers, the same on the phone and the screens
TEK_COLORS, TEK_WIDTHS = 24, 3   # the pens (hub/guest.html and web/hub.js; number 8 is the eraser) and their widths
TEK_INK_MAX = 60000    # numbers in one drawing: far more than a finger draws in 80 seconds
TEK_TRIES = 40         # guesses in one turn
TEK_DRAWER = 25        # points for who draws, for each guest who had it, up to 100

RAD_SPIN_S = 6         # Rad van fortuin: the wheel turns this long
RAD_SHOW_S = 14        # then who and what, this long
RAD_NAMES = 16         # at most this many names on the wheel (the one picked always among them)
RAD_RULES = 3          # rules on the screens; a new one pushes the oldest off
RAD_RULE_LEN = 60      # characters in a rule
# The inner ring: (on the wheel, what it means). Everything may be with fris instead.
RAD_OWN_MAX = 20       # the host's own fields on the wheel
RAD_OWN_LABEL = 10     # characters on the wheel itself
RAD_OWN_WHAT = 80      # characters of what it means
RAD_FIELDS = 16        # at most this many fields on the inner ring (more get too thin to read)
RAD_OUTCOMES = [
    ("Drink 2", "Neem 2 slokken"),
    ("Deel 2 uit", "Geef 2 slokken aan wie je wilt"),
    ("Iedereen", "Iedereen drinkt"),
    ("Regel", "Maak een regel: wie hem breekt, drinkt"),
    ("Drink 3", "Neem 3 slokken"),
    ("Maatje", "Kies een drinkmaatje: drink jij, dan drinkt die ook"),
    ("Veilig", "Veilig, deze ronde niets"),
    ("Deel 3 uit", "Verdeel 3 slokken over de anderen"),
    ("Waterval", "Waterval: jij begint, de rest volgt en stopt pas als de persoon voor hen stopt"),
    ("Proost", "Proost met je buren: jullie drinken samen"),
    ("Links", "De persoon links van je drinkt"),
    ("Adje", "Adje, of een glas fris"),
]

# Emoji's guests let float over the screens: pictures of our own (Icon.emo in icons.js), the same on every phone and TV.
# Only these six, sent by number: a phone can never put anything else up.
EMOJI = ("fire", "heart", "laugh", "clap", "party", "beer")
EMO_TAPS, EMO_COOL_S = 5, 10   # a guest can tap this many, and then has to wait this long
EMO_ROOM = 60                  # all guests together, in the time below
TOSS_KEEP_S = 8                # a log or a rocket: long enough for every screen to have looked
EMO_KEEP_S = 5                 # long enough for every screen to have looked (they do every 2 seconds)

# PubQuiz: multiple choice, (question, the right answer, three wrong ones). The screens shuffle the four.
TRIVIA_QUESTIONS = [
    ('Welke planeet staat het dichtst bij de zon?', 'Mercurius', 'Venus', 'Mars', 'Aarde'),
    ('Wat is de hoofdstad van Australië?', 'Canberra', 'Sydney', 'Melbourne', 'Perth'),
    ('Hoeveel poten heeft een spin?', '8', '6', '10', '12'),
    ('Welk gas geven planten af bij fotosynthese?', 'Zuurstof', 'Koolstofdioxide', 'Stikstof', 'Waterstof'),
    ('Wie schilderde De Nachtwacht?', 'Rembrandt', 'Vermeer', 'Van Gogh', 'Frans Hals'),
    ('In welk land staat de Machu Picchu?', 'Peru', 'Mexico', 'Chili', 'Bolivia'),
    ('Hoeveel spelers staan er per team op het veld bij voetbal?', '11', '10', '9', '12'),
    ('Wat is het scheikundige symbool van goud?', 'Au', 'Ag', 'Go', 'Gd'),
    ('Welke rivier stroomt door Caïro?', 'Nijl', 'Eufraat', 'Kongo', 'Niger'),
    ('Hoe heet de grootste oceaan op aarde?', 'Stille Oceaan', 'Atlantische Oceaan', 'Indische Oceaan', 'Noordelijke IJszee'),
    ('In welk jaar viel de Berlijnse Muur?', '1989', '1991', '1985', '1979'),
    ('Wie schreef het dagboek dat bekend werd als Het Achterhuis?', 'Anne Frank', 'Etty Hillesum', 'Annie M.G. Schmidt', 'Corrie ten Boom'),
    ('Wat is de munteenheid van Japan?', 'Yen', 'Won', 'Yuan', 'Baht'),
    ('Hoeveel snaren heeft een standaard gitaar?', '6', '4', '5', '8'),
    ('Wat is het grootste dier dat ooit heeft geleefd?', 'Blauwe vinvis', 'Potvis', 'Brachiosaurus', 'Afrikaanse olifant'),
    ('Waar staat de V in NAVO voor?', 'Verdrag', 'Vrede', 'Verenigde', 'Veiligheid'),
    ('Welke kleur krijg je als je blauw en geel mengt?', 'Groen', 'Paars', 'Oranje', 'Bruin'),
    ('Hoeveel minuten duurt een rugbywedstrijd zonder verlenging?', '80', '90', '70', '60'),
    ('Wie was de eerste mens op de maan?', 'Neil Armstrong', 'Buzz Aldrin', 'Joeri Gagarin', 'Michael Collins'),
    ('In welke stad staat het Colosseum?', 'Rome', 'Athene', 'Napels', 'Istanbul'),
    ('Hoeveel botten heeft een volwassen mens ongeveer?', '206', '180', '250', '312'),
    ('Welke componist schreef Für Elise?', 'Beethoven', 'Mozart', 'Bach', 'Chopin'),
    ('In welk gebergte ligt de Mount Everest?', 'Himalaya', 'Andes', 'Alpen', 'Rocky Mountains'),
    ('Wat is de hoofdstad van Canada?', 'Ottawa', 'Toronto', 'Vancouver', 'Montreal'),
    ('Welk metaal is vloeibaar bij kamertemperatuur?', 'Kwik', 'Lood', 'Tin', 'Aluminium'),
    ('Welke band zong Bohemian Rhapsody?', 'Queen', 'The Beatles', 'ABBA', 'The Rolling Stones'),
    ('In welk land ontstonden de Olympische Spelen?', 'Griekenland', 'Italië', 'Egypte', 'Frankrijk'),
    ('Hoeveel provincies heeft Nederland?', '12', '11', '10', '13'),
    ('Wie bedacht de relativiteitstheorie?', 'Albert Einstein', 'Isaac Newton', 'Niels Bohr', 'Stephen Hawking'),
    ('Welke vogel is het symbool van vrede?', 'Duif', 'Zwaan', 'Adelaar', 'Ooievaar'),
    ('Hoeveel kamers heeft het menselijk hart?', '4', '2', '3', '6'),
    ('Welk land heeft de vorm van een laars?', 'Italië', 'Spanje', 'Griekenland', 'Portugal'),
    ('Wat is de kleinste planeet van ons zonnestelsel?', 'Mercurius', 'Mars', 'Pluto', 'Venus'),
    ('Wie regisseerde de film Jaws?', 'Steven Spielberg', 'George Lucas', 'Ridley Scott', 'James Cameron'),
    ('Wie schilderde de Mona Lisa?', 'Leonardo da Vinci', 'Michelangelo', 'Rafaël', 'Botticelli'),
    ('Hoeveel dagen heeft een schrikkeljaar?', '366', '365', '364', '360'),
    ('In welke stad staat het Atomium?', 'Brussel', 'Antwerpen', 'Parijs', 'Luxemburg'),
    ('Wat is de hoofdstad van Spanje?', 'Madrid', 'Barcelona', 'Sevilla', 'Lissabon'),
    ('Welk getal is L in Romeinse cijfers?', '50', '100', '500', '1000'),
    ('Wie zong Thriller?', 'Michael Jackson', 'Prince', 'Stevie Wonder', 'Lionel Richie'),
    ('Hoe noem je een jong van een kangoeroe?', 'Joey', 'Pup', 'Welp', 'Kit'),
    ('Welk element heeft het symbool O?', 'Zuurstof', 'Goud', 'Osmium', 'IJzer'),
    ('Op welk continent ligt Egypte?', 'Afrika', 'Azië', 'Europa', 'Midden-Oosten'),
    ('Welke sport speel je op Wimbledon?', 'Tennis', 'Golf', 'Cricket', 'Badminton'),
    ('Hoeveel kleuren heeft een regenboog?', '7', '5', '6', '8'),
    ('Wat is het grootste land ter wereld?', 'Rusland', 'Canada', 'China', 'Verenigde Staten'),
    ('Welk dier staat op de vlag van Wales?', 'Draak', 'Leeuw', 'Eenhoorn', 'Adelaar'),
    ('Hoe heet de koning van Nederland?', 'Willem-Alexander', 'Willem-Frederik', 'Claus', 'Bernhard'),
    ('Uit hoeveel vakjes bestaat een schaakbord?', '64', '81', '100', '49'),
    ('Welke planeet heeft de bekendste ringen?', 'Saturnus', 'Jupiter', 'Uranus', 'Neptunus'),
    ('Wat is de officiële taal van Brazilië?', 'Portugees', 'Spaans', 'Braziliaans', 'Engels'),
    ('Wat is de hoofdstad van Noorwegen?', 'Oslo', 'Bergen', 'Stockholm', 'Helsinki'),
    ('Wie schreef Romeo en Julia?', 'William Shakespeare', 'Charles Dickens', 'Joost van den Vondel', 'Molière'),
    ('Hoeveel seconden zitten er in een uur?', '3600', '6000', '1440', '360'),
    ('Welk orgaan pompt het bloed door je lichaam?', 'Hart', 'Longen', 'Lever', 'Nieren'),
    ('In welk land ligt Marrakech?', 'Marokko', 'Egypte', 'Tunesië', 'Algerije'),
    ('Welke kleur heeft een smaragd?', 'Groen', 'Rood', 'Blauw', 'Paars'),
    ('Hoeveel spelers heeft een volleybalteam in het veld?', '6', '5', '7', '8'),
    ('Wat is de hoogste berg van Afrika?', 'Kilimanjaro', 'Mount Kenya', 'Atlas', 'Tafelberg'),
    ('Welk land won het WK voetbal van 2010?', 'Spanje', 'Nederland', 'Duitsland', 'Brazilië'),
]

# "Ik heb nog nooit…": the screens put "Ik heb nog nooit" in front.
NOOIT_QUESTIONS = [
    "een heel nummer verkeerd meegezongen zonder het door te hebben",
    "karaoke gezongen",
    "op een tafel gedanst",
    "een concert van voor tot achter gefilmd",
    "een nummer zo vaak gedraaid dat ik het zat werd",
    "een feest verlaten zonder gedag te zeggen",
    "me verkleed voor een themafeest",
    "een liefdesbrief geschreven",
    "per ongeluk een bericht naar de verkeerde persoon gestuurd",
    "een vliegtuig gemist",
    "in slaap gevallen op een feest",
    "gelogen over mijn leeftijd",
    "een tatoeage overwogen",
    "een dansje uit een filmpje nagedaan",
    "gezongen onder de douche tot de buren klaagden",
    "een verjaardag van een goede vriend vergeten",
    "op de eerste rij gestaan bij een concert",
    "iets gekocht om het daarna stiekem terug te brengen",
    "een nummer geschreven",
    "met iemand gezoend op oudejaarsavond",
    "aan de verkeerde kant van de weg gereden",
    "een hele nacht doorgehaald",
    "een selfie gemaakt met iemand bekends",
    "een cadeau doorgegeven dat ik zelf had gekregen",
    "een spelletje verloren en dat niet toegegeven",
    "ruzie gehad over welke muziek er op moest",
    "op een festival gekampeerd",
    "een gerecht laten aanbranden waar gasten bij waren",
    "mijn eigen verjaardag vergeten",
    "gedaan alsof ik een nummer kende",
    "naar een feest gegaan waar ik niemand kende",
    "een instrument leren spelen en het weer opgegeven",
    "iemand op het werk per ongeluk 'mam' of 'pap' genoemd",
    "een stoel kapot gezeten",
    "een sms of appje gestuurd waar ik meteen spijt van had",
    "stiekem de muziek op een feest veranderd",
    "een hele dag in mijn pyjama doorgebracht",
    "een dansles gevolgd",
    "een nummer opgezet om iemand te versieren",
    "een hele film gekeken die ik al eens had gezien zonder het door te hebben",
]

WOD_TRUTHS = [
    "Welk nummer zet je op als niemand meeluistert?",
    "Wat is het gênantste nummer in je afspeellijsten?",
    "Wie op dit feest ken je het langst?",
    "Wat is het domste dat je ooit hebt gekocht?",
    "Wat was je eerste concert?",
    "Wat is je grootste guilty pleasure?",
    "Wie was je eerste grote liefde?",
    "Welke app op je telefoon zou je niet aan je ouders laten zien?",
    "Wat is het laatste waar je om gelogen hebt?",
    "Wat is je slechtste gewoonte?",
    "Wat zou je doen met een miljoen euro?",
    "Welk talent zou je meteen willen hebben?",
    "Wat is het raarste dat je ooit hebt gegeten?",
    "Bij welke film heb je gehuild?",
    "Welke bekende Nederlander zou je wel eens willen ontmoeten?",
    "Wat is je gênantste moment op een feest?",
    "Wat is het beste cadeau dat je ooit kreeg?",
    "Welk nummer zou je op je eigen bruiloft draaien?",
    "Wat is iets wat bijna niemand hier van je weet?",
    "Wat was je bijnaam vroeger?",
    "Wat is het spannendste dat je ooit hebt gedaan?",
    "Wie hier zou het beste kunnen overleven op een onbewoond eiland?",
    "Wat is het langst dat je ooit niet hebt gedoucht?",
    "Waar heb je het laatst spijt van gehad?",
    "Welke droom wil je nog waarmaken?",
    "Wat zou je veranderen als je één dag iemand anders hier mocht zijn?",
    "Wat is het beste advies dat je ooit hebt gekregen?",
    "Welk nummer maakt je altijd blij?",
    "Wat is je vreemdste angst?",
    "Wie hier zou jij bellen als je om drie uur 's nachts hulp nodig had?",
]

WOD_DARES = [
    "Dans 30 seconden alsof niemand kijkt.",
    "Zing het refrein van het nummer dat nu speelt.",
    "Doe een bekende Nederlander na tot iemand raadt wie het is.",
    "Laat de laatste foto op je telefoon zien.",
    "Praat de komende drie minuten met een accent naar keuze.",
    "Geef iemand hier een oprecht compliment.",
    "Doe 10 squats.",
    "Spreek een voicememo in voor de host met een lofzang op dit feest.",
    "Laat iemand anders een nieuwe naam voor jou kiezen voor de rest van het spel.",
    "Doe je beste robotdans.",
    "Vertel een mop. Lacht er niemand, dan nog één.",
    "Doe een catwalk door de kamer.",
    "Neurie een nummer: de anderen raden welk het is.",
    "Doe een minuut lang alles in slow motion.",
    "Laat iemand anders je volgende emoji-reactie in een groepsapp kiezen.",
    "Maak een groepsselfie met minstens vier mensen.",
    "Speel luchtgitaar bij het volgende refrein.",
    "Doe een dier na: de anderen raden welk.",
    "Houd een korte speech voor de host.",
    "Leer iemand hier een dansje.",
    "Balanceer een minuut op één been.",
    "Vertel je beste feestverhaal in één minuut.",
    "Doe de moonwalk.",
    "Zeg het alfabet achterstevoren, zo ver als je komt.",
    "Imiteer iemand hier: de anderen raden wie.",
    "Maak een toast op de persoon links van je.",
    "Zing 'Lang zal ze leven' voor iemand die niet jarig is.",
    "Doe een minuut alsof je presentator bent van dit feest.",
    "Laat de anderen het volgende nummer voor je kiezen, en dans erop.",
    "Stuur de host een bericht op de gastenpagina met een gedichtje.",
]

# "Pittig (18+)": with it on, these come along with the lists above. Anything with someone else in it: only if they
# say yes.
NOOIT_SPICY = [
    "iemand gezoend van wie ik de naam niet wist",
    "naakt gezwommen",
    "een sexy foto gestuurd",
    "een sexy foto naar de verkeerde persoon gestuurd",
    "geflirt om een gratis drankje",
    "een one-night-stand gehad",
    "gezoend met iemand van hetzelfde geslacht",
    "het gedaan op een plek waar we betrapt hadden kunnen worden",
    "om drie uur 's nachts mijn ex een appje gestuurd",
    "gezoend met de ex van een vriend of vriendin",
    "een zuigzoen moeten verbergen",
    "in een vreemd bed wakker geworden zonder te weten hoe ik er kwam",
    "met meer dan één persoon gezoend op één avond",
    "een walk of shame gedaan",
    "gelogen over met hoeveel mensen ik heb gezoend",
    "per ongeluk een oude foto van mijn crush geliket",
    "het gedaan in een auto",
    "handboeien gebruikt, en niet bij de politie",
    "gefantaseerd over iemand die hier nu is",
    "een nepnaam gegeven aan iemand die me probeerde te versieren",
    "op de eerste date al gezoend",
    "een striptease gegeven",
    "iemand gezoend en er de volgende ochtend spijt van gehad",
    "iets ondeugends opgezocht op de computer van iemand anders",
    "verliefd geweest op een leraar",
]

WOD_TRUTHS_SPICY = [
    "Wie vind je hier het knapst?",
    "Wat is de gekste plek waar je ooit hebt gezoend?",
    "Wanneer heb je voor het laatst gezoend, en met wie?",
    "Wat is je grootste turn-on?",
    "Wat is je grootste turn-off?",
    "Wie is je huidige crush?",
    "Heb je ooit een crush gehad op iemand hier?",
    "Wat is het ondeugendste bericht dat je ooit hebt gestuurd?",
    "Wat was je slechtste date ooit?",
    "Met welke bekende Nederlander zou je wel een nachtje willen?",
    "Wat is je beste versiertruc?",
    "Wat is het gênantste dat je ooit in bed is overkomen?",
    "Wie hier is volgens jou de beste zoener?",
    "Welke datingapps staan er op je telefoon?",
    "Als je één persoon hier op date mocht nemen, wie dan?",
    "Wat is je wildste fantasie die je hardop durft te zeggen?",
    "Wat is het langst dat je zonder kus bent geweest?",
    "Heb je ooit iemand gedumpt via een appje?",
    "Wat is het eerste dat je opvalt aan iemand die je leuk vindt?",
    "Met wie hier zou je het liefst vast komen te zitten in een lift?",
]

WOD_DARES_SPICY = [
    "Bel je crush en vraag hoe het gaat. Op de speaker.",
    "Laat de groep een appje voor je crush schrijven, en verstuur het.",
    "Stuur je ex een appje: 'Ik moest net aan je denken.'",
    "Bel een willekeurig nummer uit je contacten en zeg 'ik mis je'.",
    "Doe een sexy dansje op het nummer dat nu speelt.",
    "Geef iemand een zoen op de wang. Alleen als die ja zegt.",
    "Fluister iets ondeugends in het oor van iemand die ja zegt.",
    "Laat je laatste vijf zoekopdrachten zien.",
    "Laat de laatste vijf foto's in je camerarol zien.",
    "Kijk de host 10 seconden lang zo verleidelijk mogelijk aan.",
    "Geef een lapdance van 15 seconden aan iemand die ja zegt.",
    "Doe een striptease van één kledingstuk. Een sok telt ook.",
    "Like een oude foto van je crush op Instagram.",
    "Lees het laatste appje aan je crush of partner hardop voor.",
    "Versier iemand hier met je slechtste openingszin.",
    "Speel een minuut een eerste date met de persoon links van je.",
    "Laat iemand anders een bericht sturen naar de derde chat in je WhatsApp.",
    "Doe je beste ondeugende stem en lees de songtekst van nu voor.",
    "Zet je crush 10 minuten in je status, met een hartje.",
    "Laat de groep je meest gênante app op je telefoon zoeken.",
]


# Things most people can draw in 80 seconds, and no two alike enough to be taken for each other.
TEK_WORDS = """aap, aardbei, ananas, anker, appeltaart, astronaut, bakfiets, ballon, banaan, barbecue, bezem, bibliotheek,
bijenkorf, bloempot, boerderij, boomhut, brandweerauto, brievenbus, broodrooster, bruidstaart, bruiloft, cactus, camping,
champagne, circus, citroen, clown, confetti, cowboy, dansvloer, dierentuin, dinosaurus, discobal, dolfijn, douche,
draaimolen, draak, drumstel, duikboot, egel, eenhoorn, eiland, fietspomp, flamingo, fontein, fopspeen, fototoestel,
frietjes, gieter, giraffe, gitaar, glijbaan, gordijn, graafmachine, grasmaaier, haai, hamburger, handtas, hangmat,
hartslag, heks, helikopter, hijskraan, hoefijzer, hoogslaper, horloge, hotdog, ijsbeer, ijsje, iglo, jacuzzi, jongleur,
kameel, kampvuur, kangoeroe, kapper, karaoke, kasteel, kerstboom, kerstman, ketting, kikker, klompen, knuffelbeer,
koelkast, koffer, kompas, koning, kroon, kurkentrekker, ladder, lampion, lasso, lieveheersbeestje, luchtballon, magneet,
masker, melkkoe, microfoon, mier, molen, motor, mummie, naaimachine, nachtkastje, neushoorn, octopus, olifant, ooievaar,
oorbel, paddenstoel, palmboom, pannenkoek, papegaai, paraplu, parachute, pinguïn, piraat, pizza, pompoen, pretpark,
postbode, prullenbak, puzzel, raket, regenboog, ridder, robot, rolstoel, rolschaats, ruimteschip, saxofoon, schaakbord,
schatkist, schildpad, schommel, slaapzak, slagroom, slak, sneeuwpop, sokken, spaghetti, spiegel, spijkerbroek, spin,
spook, stoplicht, strand, strijkijzer, struisvogel, surfplank, sushi, tandenborstel, tandarts, telescoop, tent, toetsenbord,
toverstaf, tractor, trampoline, trompet, tuinkabouter, tulp, vampier, verjaardag, verrekijker, vingerafdruk, vlieger,
vlinder, voetbal, vogelverschrikker, vuurtoren, vuurwerk, wasmachine, waterval, wekker, wenkbrauw, windmolenpark, wortel,
zaklamp, zandkasteel, zebra, zeemeermin, zeilboot, zonnebloem, zonnebril, zwaard, zwembad""".replace("\n", " ").split(", ")


def _word(s: str) -> str:
    """'Een Zee-meermin!' -> 'zeemeermin': letters only, no article, no accents."""
    s = unicodedata.normalize("NFKD", (s or "").lower())
    s = re.sub(r"^\s*(een|de|het|n)\s+", "", "".join(c for c in s if not unicodedata.combining(c)).replace("'", ""))
    return re.sub(r"[^a-z0-9]", "", s)


def _tek_match(guess: str, word: str) -> float:
    """1: right (a typo in a longer word is fine), else how close it is (0 to 1)."""
    g, w = _word(guess), _word(word)
    if not g:
        return 0.0
    r = difflib.SequenceMatcher(None, g, w).ratio()
    return 1.0 if g == w or (len(w) >= 6 and r >= 0.85) else min(r, .99)


def _norm(s: str) -> str:
    """'Blinding Lights (Remix) - Radio Edit feat. X' -> 'blindinglights'."""
    s = (s or "").lower()
    s = re.sub(r"[\(\[].*?[\)\]]", " ", s)          # (Remix), [Live]
    s = re.split(r"\s[-–]\s", s)[0]                  # "Song - Radio Edit"
    s = re.split(r"\s(feat\.?|ft\.?|featuring)\s", s)[0]
    s = re.sub(r"^\s*(the|de|het)\s+", "", s)        # "The Weeknd" = "Weeknd"
    return re.sub(r"[^0-9a-zà-ÿ]", "", s)


def _close(guess: str, real: str) -> bool:
    g, r = _norm(guess), _norm(real)
    if not g or not r:
        return False
    if g == r:
        return True
    if len(g) >= 4 and (r.startswith(g) and len(g) >= len(r) * 0.6):
        return True
    return difflib.SequenceMatcher(None, g, r).ratio() >= 0.82


def _lines(n):
    """Every row, column and both diagonals of an n x n card, as lists of cell numbers."""
    rows = [[r * n + c for c in range(n)] for r in range(n)]
    cols = [[r * n + c for r in range(n)] for c in range(n)]
    return rows + cols + [[i * n + i for i in range(n)], [i * n + (n - 1 - i) for i in range(n)]]


def clean_lines(text: str, n: int) -> str:
    """Like _clean, but the line breaks stay (five lines at most): a list or a heading needs them."""
    rows = [_clean(r, n) for r in str(text or "").replace("\r\n", "\n").replace("\r", "\n").split("\n")]
    return "\n".join([r for r in rows if r][:5])[:n].strip()


def _clean(text: str, n: int) -> str:
    """One line of plain text: no control characters, collapsed spaces, at most n characters."""
    text = "".join(ch for ch in str(text or "") if ch.isprintable())
    return re.sub(r"\s+", " ", text).strip()[:n]


WISHES = ("Proost!", "Gelukkig {year}!", "Veel geluk!", "Liefs!", "Dikke kus!", "Feest!")   # with a guest's fireworks; fixed, so nothing else gets on the screens
SHELL_COLORS = (("Goud", 45), ("Oranje", 24), ("Rood", 0), ("Roze", 330), ("Paars", 280), ("Blauw", 212), ("Groen", 130))   # name, hue
SHELLS = (("Bol", "ball"), ("Chrysant", "mum"), ("Wilg", "rain"), ("Palm", "palm"), ("Ring", "ring"), ("Hart", "heart"), ("Ster", "star"))   # drawn by decor.js
TOGETHER, TOGETHER_S = 3, 8      # this many guests setting off fireworks within so many seconds: a finale with all their names
FINALE_WAIT_S, FINALE_EVERY_S = 4, 60


class Toss:
    """What guests throw at the screens, with their name on it. cool: the seconds a guest waits; room: how many at once."""
    def __init__(self, cool: int, room: int):
        self.cool, self.room = cool, room
        self.items, self.used = [], {}       # [n, name, at]; voter -> when
        self.n = int(time.time() * 1000)     # goes on counting after a restart: the screens only play higher numbers

    def wait(self, voter: str, now=None) -> int:
        now = time.time() if now is None else now
        return max(0, math.ceil(self.used.get(voter, -self.cool) + self.cool - now))

    def throw(self, voter: str, name: str, now=None, extra: str = "") -> dict:
        """Returns the seconds until this guest can again; ok False: not this time."""
        now = time.time() if now is None else now
        left = self.wait(voter, now)
        if left:
            return {"ok": False, "wait": left}
        self.items = [x for x in self.items if now - x[2] < TOSS_KEEP_S]
        if len(self.items) >= self.room:
            return {"ok": False, "wait": 5}
        self.n += 1
        self.items.append([self.n, name, now, extra])
        self.used = {v: t for v, t in self.used.items() if now - t < self.cool}
        self.used[voter] = now
        return {"ok": True, "wait": self.cool}

    def view(self, now=None) -> dict:
        now = time.time() if now is None else now
        return {"n": self.n, "items": [x[:2] + x[3:] for x in self.items if now - x[2] < TOSS_KEEP_S]}


class Party(sp_race.Race, sp_pijl.Pijl, sp_pilot.Pilot, sp_guests.Guests, sp_bar.Bar):
    def __init__(self, cfg: dict):
        self.cfg = cfg
        cfg.setdefault("upnext", 3)          # how many upcoming songs the screens show
        cfg.setdefault("lyric_delay", 0)     # ms the lyrics wait (below 0: come sooner) against what Spotify reports
        cfg.setdefault("vote_on", False)     # skip votes from the guests' phones
        cfg.setdefault("vote_needed", 3)
        cfg.setdefault("msg_on", False)      # guests may send messages
        cfg.setdefault("emo_on", False)      # guests may let emoji's float over the screens
        cfg.setdefault("msg_auto", False)    # ... straight onto the screens, without the host approving them
        cfg.setdefault("photos_on", True)    # ... with a photo
        cfg.setdefault("req_on", False)      # guests may ask for a song (verzoeknummers); the host approves each
        cfg.setdefault("req_auto", False)    # ... or the Hub does, within the host's limits:
        cfg.setdefault("req_max", 2)         # this many songs per guest per hour
        cfg.setdefault("req_clean", False)   # no explicit ones
        cfg.setdefault("req_theme", "list")  # they must suit the theme (sp_wish.THEMES)
        cfg.setdefault("req_refuse", False)  # what doesn't suit it: no, instead of waiting for the host
        self.heard = []                      # [(title, artist), when]: what played lately
        cfg.setdefault("trivia_own", [])     # the host's own PubQuiz questions: [{id, q, right, wrong: [3]}]
        cfg.setdefault("wod_own", [])        # the host's own: [{id, kind "truth" or "dare", text}]
        cfg.setdefault("rad_own", [])        # the host's own fields on the wheel: [{id, label, what}]
        cfg.setdefault("spicy", False)       # "Pittig (18+)": the spicy questions and dares come along
        cfg.setdefault("album_show", "off")  # the photo album as a slideshow on the screens: off, or pause (during a pause)
        if cfg["album_show"] not in ("off", "pause"):
            cfg["album_show"] = "pause"       # "Altijd" is gone: only during a pause, or by hand from the dashboard
        cfg["album_now"] = False             # the host put the slideshow on by hand (until they stop it; not kept)
        self.can_vote = lambda: True         # the Hub can put a song in the queue (the Hub sets this)
        self.album_n = lambda: 0             # the number of photos in the album (the Hub sets this)
        self.album_days = lambda: []         # [{day, n}]: the album's days (the Hub sets this)
        self.emo = []                        # [number, which emoji, when], the last seconds
        self.emo_n = int(time.time() * 1000)   # goes on counting after a restart: the screens only play higher numbers
        self.emo_used = {}                   # voter -> (how many of their taps are gone, when the last one was)
        self.song = ""                       # Spotify id of the song the votes and the round are about
        self.voters = set()
        self.quiz_on = False
        self.year_on = False
        self.yround = None                   # {id, year, until, reveal_until, guesses{voter: year}, done}
        self.buzz_on = False
        self.buzz = None                     # {id, title, open_at, close_at, who {voter, name} or None, out{voter},
        #                                       ok {name, until} or None}
        self.round = None                    # {id, title, artist, start, until, reveal_until, guesses{voter: {...}}}
        self.scores = {}                     # voter -> {"name", "pts", "quiz", "bingo", "next"}
        self.names = {}                      # voter -> name
        cfg.setdefault("miles_on", True)     # "Al 50 nummers gedraaid" in the island
        self.mile = None                     # the milestone on the screens: {id, at, kind, n, small}
        self.mile_lv, self.mile_wait, self.mile_from = {}, {}, time.time()   # kind -> highest one passed; kind -> (n, since)
        self.logs, self.rockets = Toss(30, 4), Toss(20, 12)   # logs on the fire, fireworks with a name
        self.ready, self.ready_for, self.ready_told = {}, 0, 0   # fireworks put ready for midnight: voter -> [wish, colour, shape]; which midnight; and which one the screens told about
        self.shots, self.finale_at, self.finales = [], 0, Toss(0, 1)   # who set off fireworks lately; when the finale comes; the last one
        self.winner_until = 0.0              # "Winnaar van de avond" on the screens until then
        self.winner_kind = "winner"          # ... or "stand": the Tussenstand
        # Messages
        self.msgs = []                       # waiting for the host: {id, voter, name, text, at}
        self.shown = []                      # approved, still to show: {id, name, text}
        self.msg_now = None                  # on the screens now: {id, name, text, until}
        self.msg_last = {}                   # voter -> when they last sent one
        self.guests_seen = {}                # voter -> when their guest page last asked
        self.dj_msgs = []                    # from the DJ to the host: {id, text, urgent, at, answer: ""/"ok"/"no", by: helpers who come}
        # Verzoeknummers: {id, voter, name, uri, title, artist, art, at, votes{voter}, state}; the newest last.
        # state: wait, ok, no or err; in DJ Mode also played.
        self.reqs = []
        self.req_now = None   # the request that plays now: {id, voter, name, title, artist, at}, until the song changes
        self.notes = []                      # guests' messages as the DJ page shows them: {id, name, text, at, only}
        self.req_last = {}                   # voter -> when they last asked for one
        self.ha_new = []                     # what guests sent since the last look, as events: [(type, data)]
        # A playlist for "Stem het volgende nummer" and bingo
        self.pool = []                       # [{id, uri, title, artist}]
        self.pool_name = ""
        # "Stem het volgende nummer"
        self.next_on = False
        self.next = None                     # {id, song, options[track], votes{voter: i}, queued: i or None}
        self.next_recent = []                # ids offered lately, so the same ones don't come back every time
        # Muziekbingo
        self.bingo = None                    # {id, played{id}, played_titles{norm}, cards{voter: [pool index]},
        #                                       winners[{voter, name}], show {name, rank, until}}
        # "Ik heb nog nooit…"
        self.nooit_on = False
        self.nooit = None                    # {id, q, until, reveal_until, answers{voter: True/False}, named{voter}}
        self.nooit_used = []                 # questions from the list asked lately, so they don't come back soon
        # Trivia
        self.trivia_on = False
        self.trivia = None                   # {id, q, until, reveal_until, answers{voter: text}}
        self.trivia_used = []
        self.trivia_next = 0.0
        # "Waarheid of durven"
        self.wod_on = False
        self.wod_in = set()                  # voters who signed up: only they can be picked
        self.wod = None                      # {id, voter, name, choice "", "truth" or "dare", text, until, swapped,
        #                                       done {ok, until} or None}
        self.wod_turns = {}                  # voter -> how often picked tonight (who had fewest turns goes first)
        self.wod_used = {"truth": [], "dare": []}
        # "Tekenen en raden"
        self.tek_on = False
        self.tek_in = set()                  # voters who signed up: only they get to draw (everyone may guess)
        self.tek = None                      # {id, voter, name, options[3], word, start, until, ink[], ink_n,
        #                                       tries{voter: n}, right[(voter, name, pts)], done (when it leaves, or 0)}
        self.tek_turns = {}                  # voter -> how often picked tonight
        self.tek_used = []
        self.tek_next = 0.0
        self.race_init()                     # the Pakjesrace, with Christmas only (sp_race.py)
        for g in self.AUTO_GAMES:   # when the next round comes by itself
            setattr(self, g + "_next", 0.0)
        self.pijl_init()                     # Vuurpijl op scherp, with New Year only (sp_pijl.py)
        self.bar_init()                      # orders for the bar and the kitchen (sp_bar.py)
        self.guests_init()                   # the guest list (sp_guests.py)
        self.pilot_init()                    # Automodus: the Hub picks the games (sp_pilot.py)
        # Rad van fortuin
        self.rad_on = False
        self.rad_in = set()                  # voters who signed up
        self.rad = None                      # {id, voter, name, names[], pick, oi, at, land, rule (made or not)}
        self.rad_rules = []                  # [{id, name, text}], the newest last
        self.rad_next = 0.0                  # "Automatisch draaien": the next spin is due then (0: not planned yet)
        self.nooit_next = self.wod_next = 0.0   # the same for "Ik heb nog nooit" and "Waarheid of durven"
        # The evening in numbers, for the thank-you screen and the big pause: songs played, by artist, messages sent.
        self.songs, self.artists, self.msg_count, self.emo_count, self.req_count = 0, {}, 0, 0, 0
        self.history = []                    # [minute, guests here, songs played] for the dashboard's charts

    # ---------- songs ----------
    def on_song(self, song_id: str, title: str, artist: str, year: int = 0):
        """A new song on the account: votes start over, a quiz round starts, bingo marks it, a next-song vote opens."""
        if song_id == self.song:
            return
        self.song = song_id
        self.voters = set()
        self.req_now = None
        r = next((r for r in self.reqs if r["state"] == "ok" and song_id and r["uri"].endswith(":" + song_id)), None)
        if r:   # Spotify: an approved request has come up in the queue
            self._req_playing(r)
        if title:
            self.songs += 1
            self.heard = [h for h in self.heard if time.time() - h[1] < REQ_AGAIN_S] + [((_norm(title), _norm(artist.split(",")[0])), time.time())]
            a = (artist or "").split(",")[0].strip()
            if a:
                self.artists[a] = self.artists.get(a, 0) + 1
        if title and self._song_round("quiz"):
            now = time.time()
            self.round = {"id": secrets.token_hex(4), "title": title, "artist": artist, "start": now,
                          "until": now + QUIZ_GUESS_S, "reveal_until": now + QUIZ_GUESS_S + QUIZ_REVEAL_S,
                          "guesses": {}}
        else:
            self.round = None
        self.set_year(self.year_on, title if title and self._song_round("year") else "", year)
        self.set_buzz(self.buzz_on, title if title and self._song_round("buzz") else "")
        if self.bingo is not None and song_id:
            self.bingo["played"].add(song_id)
            self._bingo_seen(song_id, title)
            if title:
                self.bingo["played_titles"].add(_norm(title))
        if self.next_on and not self.pilot_full("next"):
            self._next_round()

    # ---------- the evening's scoreboard ----------
    def add_points(self, voter: str, name: str, pts: int, game: str):
        s = self.scores.setdefault(voter, {"name": name or "Gast", "pts": 0, "quiz": 0, "bingo": 0, "next": 0, "year": 0, "buzz": 0, "wod": 0, "trivia": 0, "tek": 0})
        if name:
            s["name"] = name
        s["pts"] += pts
        s[game] = s.get(game, 0) + pts
        return s["pts"]

    def top(self, n=5):
        """[name, points], and a third item for a star behind the name: 1 a helper, 2 the host, 3 a mede-host, plus 4 birthday, 8 the DJ."""
        co = sp_hosts.stars(self.cfg)
        return [[s["name"], s["pts"]] + ([co[v]] if v in co else []) for v, s in sorted(self.scores.items(), key=lambda kv: -kv[1]["pts"])[:n]]

    def rank(self, voter):
        order = sorted(self.scores, key=lambda v: -self.scores[v]["pts"])
        return order.index(voter) + 1 if voter in order else 0

    def show_winner(self, kind="winner"):
        """The winner of the evening (and the top 5) on every screen, for a while. kind "stand": the standings so
        far (Tussenstand), the same board halfway through the party."""
        if not self.scores:
            return False
        self.winner_until = time.time() + WINNER_SHOW_S
        self.winner_kind = "stand" if kind == "stand" else "winner"
        return True

    def new_party(self):
        """Every score back to zero (the quiz, bingo and next-song points)."""
        self.scores = {}
        self.winner_until = 0.0
        self.songs, self.artists, self.msg_count, self.emo_count, self.req_count = 0, {}, 0, 0, 0
        self.history = []
        self.mile, self.mile_lv, self.mile_wait = None, {k: v for k, v in self.mile_lv.items() if k == "photos"}, {}
        self.notes = []
        self.dj_msgs = []
        self.sent = {}
        self.bar_reset()
        if self.bingo:
            self.bingo["winners"] = []

    def reset_scores(self):   # the dashboard's older "Scores wissen"
        self.new_party()

    def stats(self, at=None) -> dict:
        """The evening in numbers, up to `at` (now): songs and artists, how long and how busy it was, what the guests sent,
        the winner and the best bingo player."""
        first = next((m for m, _, n in self.history if n), 0)     # the minute the first song played
        busy = max(self.history, key=lambda h: h[1], default=None)
        busy = busy if busy and busy[1] > 1 else None
        top = self.top(3)
        bingo = max(self.scores.values(), key=lambda s: s.get("bingo", 0), default=None)
        return {"songs": self.songs, "artist": max(self.artists, key=self.artists.get) if self.artists else "",
                "artist_n": max(self.artists.values(), default=0), "artists": len(self.artists),
                "mins": max(0, int((at or time.time()) // 60) - first) if first else 0,
                "guests": busy[1] if busy else 0, "busy": time.strftime("%H:%M", time.localtime(busy[0] * 60)) if busy else "",
                "emos": self.emo_count, "reqs": self.req_count, "pts": sum(s["pts"] for s in self.scores.values()),
                "msgs": self.msg_count, "top": top, "winner": top[0][0] if top else "",
                "bingo": bingo["name"] if bingo and bingo.get("bingo") else ""}

    HISTORY_MAX = 720      # minutes kept for the charts: 12 hours

    def sample(self):
        """Once a minute: how many guests are here and how many songs have played, for the dashboard's charts."""
        m = int(time.time() // 60)
        if self.history and self.history[-1][0] == m:
            return
        here = sum(1 for t in self.guests_seen.values() if time.time() - t < self.GUEST_ACTIVE_S)
        self.history.append([m, here, self.songs])
        del self.history[:-self.HISTORY_MAX]

    # ---------- milestones ----------
    MILES = {"songs": (25, 50, 100, 150, 200, 250, 300, 400, 500), "guests": (10, 20, 30, 40, 50, 75, 100, 150, 200),
             "msgs": (25, 50, 100, 150, 200, 300, 400, 500), "photos": (10, 25, 50, 100, 150, 200, 300, 400, 500),
             "emos": (100, 250, 500, 1000, 2000, 3000, 5000)}
    MILE_SHOW_S, MILE_GAP_S, MILE_OLD_S, MILE_START_S = 90, 240, 1200, 90

    def miles_tick(self, photos: int, free: bool):
        """Every second. Passing a round number is told once, one at a time, when the screens are free for it.
        The first minute and a half only looks: after a restart the guests come back, and the album was there already."""
        now = time.time()
        here = sum(1 for t in self.guests_seen.values() if now - t < self.GUEST_ACTIVE_S)
        for kind, n in (("songs", self.songs), ("guests", here), ("msgs", self.msg_count), ("photos", photos), ("emos", self.emo_count)):
            lv = max((m for m in self.MILES[kind] if m <= n), default=0)
            if lv > self.mile_lv.get(kind, 0):
                if now - self.mile_from > self.MILE_START_S:
                    self.mile_wait[kind] = (lv, now)
                self.mile_lv[kind] = lv
        self.mile_wait = {k: w for k, w in self.mile_wait.items() if now - w[1] < self.MILE_OLD_S}
        if not self.cfg.get("miles_on", True):
            self.mile, self.mile_wait = self.mile if self.mile and self.mile["kind"] == "ready" else None, {}
        if not self.mile_wait or not free or self.mile and now - self.mile["at"] < self.MILE_GAP_S or self._screen_busy(now):
            return
        kind = min(self.mile_wait, key=lambda k: self.mile_wait[k][1])
        n, since = self.mile_wait[kind]
        if now - since < 12:   # a new song comes with its own big moment first
            return
        del self.mile_wait[kind]
        small = {"songs": f"Van {len(self.artists)} artiesten" if len(self.artists) > 1 else "", "guests": "Op de gastenpagina",
                 "msgs": "Van jullie allemaal", "photos": "In het fotoalbum", "emos": "Van jullie allemaal"}[kind]
        self.mile = {"id": secrets.token_hex(4), "at": now, "kind": kind, "n": n, "small": small}

    # ---------- skip votes ----------
    GUEST_ACTIVE_S = 30    # a guest page that asked within this long counts as open

    def seen(self, voter: str):
        """A guest page asked for its state: that guest is here (for "Automatisch" skip votes)."""
        now = time.time()
        self.guests_seen[voter] = now
        self.cfg.setdefault("guest_ok", True)   # a guest page has worked once: the start wizard's last step stays done
        if len(self.guests_seen) > 500:
            self.guests_seen = {v: t for v, t in self.guests_seen.items() if now - t < self.GUEST_ACTIVE_S}

    def need(self) -> int:
        """Votes needed to skip: the dashboard's number, or with "Automatisch" (0) more than half of the guests
        who have the guest page open (5 guests: 3 votes)."""
        n = int(self.cfg.get("vote_needed", 3))
        if n > 0:
            return n
        now = time.time()
        here = sum(1 for t in self.guests_seen.values() if now - t < self.GUEST_ACTIVE_S)
        return max(1, here // 2 + 1)

    def vote(self, voter: str, dj: bool = False):
        """Returns (votes, needed, skip_now). With a DJ nothing is skipped: the DJ page shows the votes."""
        need = self.need()
        if not self.cfg.get("vote_on") or not self.song:
            return len(self.voters), need, False
        self.voters.add(voter)
        if len(self.voters) >= need and not dj:
            self.voters = set()
            self.song = ""          # the skipped song can't be voted on again; the next one comes in on refresh
            return need, need, True
        return len(self.voters), need, False

    # ---------- quiz ----------
    # One game at a time: starting one stops whichever was on. ("Stem het volgende nummer" is not a game here.)
    GAMES = ("quiz", "year", "buzz", "nooit", "trivia", "wod", "rad", "tek", "race", "pijl", "bingo")

    def games_on(self):
        return [g for g in self.GAMES if (self.bingo is not None if g == "bingo" else getattr(self, g + "_on"))]

    def _solo(self, keep: str):
        for g in self.games_on():
            if g != keep:
                getattr(self, "set_" + g)(False)

    def set_quiz(self, on: bool):
        if on and not self.quiz_on:
            self._solo("quiz")
            self.quiz_next = 0.0   # the first round right away
        self.quiz_on = on
        if on:   # the vote shows songs that are about to play: no guessing then
            self.next_on, self.next = False, None
        else:
            self.round = None

    def guess(self, voter: str, name: str, text: str) -> dict:
        name = _clean(name, 24) or self.names.get(voter) or "Gast"
        self.names[voter] = name
        r, now = self.round, time.time()
        if not r or now > r["until"]:
            return {"ok": False, "msg": "Er loopt nu geen ronde. Wacht op het volgende nummer."}
        g = r["guesses"].setdefault(voter, {"tries": 0, "pts": 0, "part": ""})
        if g["part"] == "title":
            return {"ok": True, "msg": "Je had hem al goed.", "pts": g["pts"]}
        if g["tries"] >= MAX_TRIES:
            return {"ok": False, "msg": "Je hebt al 3 keer geraden voor dit nummer."}
        g["tries"] += 1
        speed = max(20, int(100 - 5 * (now - r["start"])))
        part, pts = "", 0
        if _close(text, r["title"]):
            part, pts = "title", speed
        elif any(_close(text, a) for a in re.split(r",|&| x ", r["artist"]) if a.strip()) and g["part"] != "artist":
            part, pts = "artist", speed // 2
        if not part:
            left = MAX_TRIES - g["tries"]
            return {"ok": False, "msg": f"Helaas, niet goed. Nog {left} {'poging' if left == 1 else 'pogingen'}." if left
                    else "Helaas. Het antwoord komt zo op het scherm."}
        gained = max(0, pts - g["pts"]) if part == "title" else pts
        g["part"], g["pts"] = part, pts if part == "title" else g["pts"] + pts
        total = self.add_points(voter, name, gained, "quiz")
        return {"ok": True, "pts": total,
                "msg": f"Goed, +{gained} punten" + ("" if part == "title" else " voor de artiest. Weet je de titel ook?")}

    # ---------- "Raad het jaar" ----------
    def set_year(self, on: bool, title: str = "", year: int = 0):
        """On or off; with the song playing: a round on it (the dashboard switching it on, or a new song)."""
        now = time.time()
        if on and not self.year_on:
            self._solo("year")
            self._plan("year", now)
        self.year_on = bool(on)
        self.yround = {"id": secrets.token_hex(4), "year": int(year or 0), "until": now + YEAR_GUESS_S,
                       "reveal_until": now + YEAR_GUESS_S + YEAR_REVEAL_S, "guesses": {}, "done": False} \
            if on and title and year else None

    def year_guess(self, voter: str, name: str, year) -> dict:
        r = self.yround
        if not self.year_on or not r or time.time() > r["until"]:
            return {"ok": False, "msg": "Er loopt nu geen ronde. Wacht op het volgende nummer."}
        try:
            year = int(year)
        except (TypeError, ValueError):
            year = 0
        if not 1900 <= year <= 2100:
            return {"ok": False, "msg": "Vul een jaartal in, zoals 1985."}
        self.names[voter] = _clean(name, 24) or self.names.get(voter) or "Gast"
        r["guesses"][voter] = year
        return {"ok": True, "msg": f"Je zegt {year}. Je kunt het nog veranderen tot de tijd om is."}

    def _year_close(self, now):
        """The time is up: points for every guess, once. 100 for the right year, 10 less for every year off."""
        r = self.yround
        if r and not r["done"] and now >= r["until"]:
            r["done"] = True
            for voter, y in r["guesses"].items():
                pts = max(0, YEAR_POINTS - 10 * abs(y - r["year"]))
                if pts:
                    self.add_points(voter, self.names.get(voter, ""), pts, "year")

    def _year_best(self):
        r = self.yround
        order = sorted(r["guesses"].items(), key=lambda g: abs(g[1] - r["year"]))[:5]
        return [[self.names.get(v, "Gast"), y] for v, y in order]

    # ---------- "Snelle ronde" ----------
    def set_buzz(self, on: bool, title: str = ""):
        """On or off; with the song playing: a round on it (the dashboard switching it on, or a new song)."""
        now = time.time()
        if on and not self.buzz_on:
            self._solo("buzz")
            self._plan("buzz", now)
        self.buzz_on = bool(on)
        self.buzz = {"id": secrets.token_hex(4), "title": title, "open_at": now + BUZZ_AFTER_S,
                     "close_at": now + BUZZ_AFTER_S + BUZZ_OPEN_S, "who": None, "out": set(), "ok": None} \
            if on and title else None

    def buzz_live(self, now=None) -> bool:
        """The snelle ronde of this song is still on (the title stays hidden): nobody right yet, within its time or
        waiting for the host's verdict."""
        z, now = self.buzz, now or time.time()
        return bool(self.buzz_on and z and not z["ok"] and (z["who"] or now < z["close_at"]))

    def hides_song(self, now=None) -> bool:
        """Guessing the title (the quiz or the snelle ronde): the song stays hidden."""
        r, now = self.round, now or time.time()
        return bool(self.quiz_on and r and now < r["until"]) or self.buzz_live(now)

    def buzzer(self, voter: str, name: str) -> dict:
        z, now = self.buzz, time.time()
        if not self.buzz_live(now):
            return {"ok": False, "msg": "Er is nu geen snelle ronde. Wacht op het volgende nummer."}
        if now < z["open_at"]:
            return {"ok": False, "msg": f"Nog even: over {int(z['open_at'] - now) + 1} seconden mag je drukken."}
        if voter in z["out"]:
            return {"ok": False, "msg": "Jij had het al fout bij dit nummer. Bij het volgende mag je weer."}
        if z["who"]:
            return {"ok": False, "msg": ("Jij was de eerste. Zeg de titel hardop." if z["who"]["voter"] == voter
                                         else z["who"]["name"] + " was je voor.")}
        name = _clean(name, 24) or self.names.get(voter) or "Gast"
        self.names[voter] = name
        z["who"] = {"voter": voter, "name": name, "until": now + BUZZ_TYPE_S if self.judges_itself() else 0}
        return {"ok": True, "msg": "Jij was de eerste. " + ("Typ snel de titel." if z["who"]["until"] else "Zeg de titel hardop.")}

    def buzz_answer(self, voter: str, text: str) -> dict:
        """"Ik speel mee": nobody judges out loud, so the first one types the title and the Hub checks it."""
        z = self.buzz
        if not self.buzz_live() or not z["who"] or z["who"]["voter"] != voter or not z["who"].get("until"):
            return {"ok": False, "msg": "Je bent nu niet aan de beurt."}
        if not _clean(text, 80):
            return {"ok": False, "msg": "Typ eerst de titel."}
        right = _close(text, z["title"])
        self.buzz_verdict(right)
        return {"ok": right, "msg": f"Goed, +{BUZZ_POINTS} punten." if right else "Helaas. De anderen mogen weer drukken."}

    def _buzz_tick(self, now):
        """Typed nothing in time: wrong, and the buzzer opens again for the others."""
        z = self.buzz
        if self.buzz_on and z and z["who"] and z["who"].get("until") and now > z["who"]["until"] and not z["ok"]:
            self.buzz_verdict(False)

    def buzz_verdict(self, ok: bool) -> bool:
        """The host: right (points, done for this song) or wrong (the buzzer opens again for the others)."""
        z = self.buzz
        if not z or not z["who"] or z["ok"]:
            return False
        w = z["who"]
        if ok:
            self.add_points(w["voter"], w["name"], BUZZ_POINTS, "buzz")
            z["ok"] = {"name": w["name"], "until": time.time() + BUZZ_SHOW_S}
        else:
            z["out"].add(w["voter"])
        z["who"] = None
        return True

    # ---------- "Ik heb nog nooit…" ----------
    def set_nooit(self, on: bool):
        """On (the first question right away) or off."""
        if on and not self.nooit_on:
            self._solo("nooit")
        self.nooit_on = bool(on)
        self.nooit = None
        self.nooit_next = 0.0
        if on:
            self.nooit_ask()

    def nooit_ask(self, text: str = "") -> str:
        """A new question: the host's own words, or one from the list. '' when done, else why not."""
        if not self.nooit_on:
            return "Zet Ik heb nog nooit eerst aan."
        q = _clean(text, NOOIT_MAX)
        q = re.sub(r"^\s*ik\s+heb\s+(nog\s+)?nooit\s*[.…]*\s*", "", q, flags=re.I)   # the screens say that part
        if not q:
            pool = NOOIT_QUESTIONS + (NOOIT_SPICY if self.cfg.get("spicy") else [])
            q = random.choice([x for x in pool if x not in self.nooit_used] or pool)
            self.nooit_used = (self.nooit_used + [q])[-(len(pool) - 5):]
        now = time.time()
        self.nooit = {"id": secrets.token_hex(4), "q": q, "until": now + NOOIT_ANSWER_S,
                      "reveal_until": now + NOOIT_ANSWER_S + NOOIT_SHOW_S, "answers": {}, "named": set()}
        self._plan("nooit", now)   # a question by hand also starts the wait anew
        return ""

    def nooit_answer(self, voter: str, name: str, did, named) -> dict:
        r = self.nooit
        if not self.nooit_on or not r or time.time() >= r["until"]:
            return {"ok": False, "msg": "Er is nu geen vraag. Wacht op de volgende."}
        self.names[voter] = _clean(name, 24) or self.names.get(voter) or "Gast"
        r["answers"][voter] = bool(did)
        r["named"].discard(voter)
        if did and named:
            r["named"].add(voter)
        return {"ok": True, "msg": ("Wel gedaan" + (", met je naam op het scherm" if voter in r["named"] else ", zonder je naam")
                                    if did else "Nog nooit") + ". Je kunt het veranderen tot de tijd om is."}

    def _nooit_result(self):
        """{n, did, pct, names}; pct None with too few answers (it would give away who did what)."""
        r = self.nooit
        n, did = len(r["answers"]), sum(1 for v in r["answers"].values() if v)
        return {"n": n, "did": did, "pct": round(did * 100 / n) if n >= NOOIT_MIN else None,
                "names": sorted(self.names.get(v, "Gast") for v in r["named"] if r["answers"].get(v))[:12]}

    # ---------- Trivia ----------
    def set_trivia(self, on: bool):
        """On (the first question right away) or off."""
        if on and not self.trivia_on:
            self._solo("trivia")
        self.trivia_on = bool(on)
        self.trivia = None
        self.trivia_next = 0.0
        if on:
            self.trivia_ask()

    def trivia_ask(self, text: str = "") -> str:
        """A new question: the host's own words (open: no options, nothing to check), or one from the list
        (multiple choice, the four options shuffled). '' when done, else why not."""
        if not self.trivia_on:
            return "Zet PubQuiz eerst aan."
        q, options, right = _clean(text, TRIVIA_MAX), [], None
        if not q:   # the list, with the host's own questions mixed in
            pool = TRIVIA_QUESTIONS + [(o["q"], o["right"], *o["wrong"]) for o in self.cfg.get("trivia_own", [])]
            q, *options = random.choice([x for x in pool if x[0] not in self.trivia_used] or pool)
            self.trivia_used = (self.trivia_used + [q])[-(len(pool) - 5):]
            answer = options[0]
            random.shuffle(options)
            right = options.index(answer)
        now = time.time()
        self.trivia = {"id": secrets.token_hex(4), "q": q, "options": options, "right": right,
                       "until": now + TRIVIA_ANSWER_S, "reveal_until": now + TRIVIA_ANSWER_S + TRIVIA_SHOW_S, "answers": {}}
        self._plan("trivia", now)
        return ""

    def trivia_answer(self, voter: str, name: str, text: str = "", pick=None) -> dict:
        """pick: the option (0-3) of a multiple-choice question; text: the answer to the host's own question."""
        r = self.trivia
        if not self.trivia_on or not r or time.time() >= r["until"]:
            return {"ok": False, "msg": "Er is nu geen vraag. Wacht op de volgende."}
        if r["options"]:
            if not isinstance(pick, int) or isinstance(pick, bool) or not 0 <= pick < len(r["options"]):
                return {"ok": False, "msg": "Kies een van de antwoorden."}
            answer = pick
        else:
            answer = _clean(text, TRIVIA_ANSWER_MAX)
            if not answer:
                return {"ok": False, "msg": "Typ eerst je antwoord."}
        self.names[voter] = _clean(name, 24) or self.names.get(voter) or "Gast"
        r["answers"][voter] = answer
        return {"ok": True, "msg": "Je antwoord staat erin. Je kunt het veranderen tot de tijd om is."}

    def trivia_own_add(self, q: str, right: str, wrong) -> str:
        """The host's own multiple-choice question: the right answer and three wrong ones. '' when done, else why not."""
        q, right = _clean(q, TRIVIA_MAX), _clean(right, TRIVIA_ANSWER_MAX)
        wrong = [_clean(str(w), TRIVIA_ANSWER_MAX) for w in (wrong if isinstance(wrong, list) else [])][:3]
        own = self.cfg.setdefault("trivia_own", [])
        if len(q) < 3:
            return "Typ eerst een vraag."
        if not right or len(wrong) < 3 or not all(wrong):
            return "Vul het goede antwoord en drie foute antwoorden in."
        if len({a.lower() for a in [right, *wrong]}) < 4:
            return "De vier antwoorden moeten verschillen."
        if any(o["q"].lower() == q.lower() for o in own):
            return "Die vraag staat er al in."
        if len(own) >= TRIVIA_OWN_MAX:
            return f"Er staan er al {TRIVIA_OWN_MAX}. Haal er eerst een paar weg."
        own.append({"id": secrets.token_hex(4), "q": q, "right": right, "wrong": wrong})
        return ""

    def trivia_own_del(self, own_id: str) -> bool:
        own = self.cfg.get("trivia_own", [])
        keep = [o for o in own if o["id"] != own_id]
        self.cfg["trivia_own"] = keep
        return len(keep) != len(own)

    def _trivia_ok(self, answer):
        """Right (True), wrong (False), or None for the host's own question (nothing to check)."""
        return None if self.trivia["right"] is None else answer == self.trivia["right"]

    def _trivia_settle(self, now=None):
        """Once the time is up: TRIVIA_POINTS for everyone with the right answer, once per question. A question
        of the host's own is open and gives no points."""
        r = self.trivia
        if not (self.trivia_on and r and r["options"]) or r.get("scored") or (now or time.time()) < r["until"]:
            return
        r["scored"] = True
        for voter, answer in r["answers"].items():
            if answer == r["right"]:
                self.add_points(voter, self.names.get(voter, ""), TRIVIA_POINTS, "trivia")

    def _trivia_right(self):
        r = self.trivia
        return None if r["right"] is None else r["options"][r["right"]]

    def _trivia_result(self):
        """Multiple choice: the four options in order, [{text, n, names, ok}]. The host's own question: everyone's
        answers, the same ones together (case and spaces don't count), the most-given first, at most 8."""
        r, names = self.trivia, lambda vs: sorted(self.names.get(v, "Gast") for v in vs)[:6]
        if r["options"]:
            return [{"text": o, "ok": k == r["right"], "n": len(vs := [v for v, a in r["answers"].items() if a == k]),
                     "names": names(vs)} for k, o in enumerate(r["options"])]
        groups = {}
        for v, t in r["answers"].items():
            g = groups.setdefault(re.sub(r"\W+", " ", t.lower()).strip() or t.lower(), {"text": t, "ok": None, "voters": []})
            g["voters"].append(v)
        out = sorted(groups.values(), key=lambda g: (-len(g["voters"]), g["text"].lower()))[:8]
        return [{"text": g["text"], "ok": None, "n": len(g["voters"]), "names": names(g["voters"])} for g in out]

    # ---------- Rad van fortuin ----------
    def set_rad(self, on: bool):
        if on and not self.rad_on:
            self._solo("rad")
        self.rad_on = bool(on)
        self.rad = None
        self.rad_next = 0.0

    AUTO_MAX = 30     # "Volgende ronde": 0 (the host starts it), DIRECT, or every 1 to 30 minutes, per minute
    DIRECT = -1       # as soon as the round before it has left the screens
    BREATH_S = 6      # ... and everyone had a moment
    SONG_GAMES = ("quiz", "year", "buzz")   # a round belongs to a song: 0 is every song, minutes skip the songs in between
    AUTO_GAMES = SONG_GAMES + ("rad", "nooit", "trivia", "wod", "tek", "race", "pijl", "bingo")

    def set_auto(self, game: str, mins) -> None:
        mins = int(mins or 0)
        low = 0 if game in self.SONG_GAMES else self.DIRECT
        self.cfg[game + "_auto"] = mins if low <= mins <= self.AUTO_MAX else 0
        setattr(self, game + "_next", 0.0)   # the first one a full interval from now

    def set_rad_auto(self, mins) -> None:
        self.set_auto("rad", mins)

    def _plan(self, game: str, now: float) -> None:
        mins = self.auto_mins(game)
        setattr(self, game + "_next", now + mins * 60 if mins > 0 else 0.0)

    def _song_round(self, game: str) -> bool:
        """A new song: does this game play a round on it? Every song, or once its minutes are over."""
        now = time.time()
        if not getattr(self, game + "_on") or now < getattr(self, game + "_next") or self.pilot_full(game):
            return False
        self._plan(game, now)
        return True

    def _next_ms(self, game: str) -> int:
        """For the dashboard: when the next automatic round is due (0: off)."""
        nxt = getattr(self, game + "_next")
        return int(nxt * 1000) if (self.bingo is not None if game == "bingo" else getattr(self, game + "_on")) and self.cfg.get(game + "_auto") and nxt else 0

    def _screen_busy(self, now) -> bool:
        """Something else fills the screen now: a quiz round, another game, a bingo or the winner."""
        s = self.screen(int(now * 1000)) or {}
        return self.voting(now) or any(k in s for k in ("quiz", "year", "buzz", "nooit", "trivia", "wod", "rad", "tek", "race", "pijl", "winner")) or \
            bool((s.get("bingo") or {}).get("show"))

    def games_auto(self, busy=False) -> bool:
        """Every second: the game that is on plays its next round by itself when it's time and the screen is free
        (busy: the Hub's own notice, break or end). The rad needs two guests on the wheel, Waarheid of durven one
        who joined. True when a round started."""
        now = time.time()
        self._trivia_settle(now)
        self._tek_settle(now)
        self.race_tick(now)
        self.pijl_tick(now)
        self._buzz_tick(now)
        self._bingo_again(now, busy)
        for game, go in (("rad", self.rad_spin), ("nooit", self.nooit_ask), ("trivia", self.trivia_ask),
                         ("wod", self.wod_pick), ("tek", self.tek_pick), ("race", self.race_start), ("pijl", self.pijl_start)):
            mins = self.auto_mins(game)
            if not (getattr(self, game + "_on") and mins):
                continue
            if mins == self.DIRECT and (busy or self._screen_busy(now)):
                setattr(self, game + "_next", 0.0)   # the wait starts once the screens are free
                continue
            if not getattr(self, game + "_next"):
                setattr(self, game + "_next", now + (self.BREATH_S if mins == self.DIRECT else mins * 60))
                continue
            if now < getattr(self, game + "_next") or busy or self._screen_busy(now) or \
                    (game == "rad" and len(self.rad_players(now)) < 2):
                continue   # waits: the round starts as soon as all is well
            if go() == "":
                return True
        return False

    def rad_join(self, voter: str, name: str, join: bool) -> dict:
        if not self.rad_on:
            return {"ok": False, "msg": "Het Rad van fortuin staat nu uit."}
        if join:
            self.names[voter] = _clean(name, 24) or self.names.get(voter) or "Gast"
            self.rad_in.add(voter)
            return {"ok": True, "msg": "Je staat op het rad. Succes."}
        self.rad_in.discard(voter)
        return {"ok": True, "msg": "Je staat niet meer op het rad."}

    def rad_players(self, now=None):
        now = now or time.time()
        return [v for v in self.rad_in if now - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S]

    def rad_spin(self) -> str:
        """The host spins: a name (not the same one twice in a row) and an outcome. '' when done, else why not."""
        if not self.rad_on:
            return "Zet het Rad van fortuin eerst aan."
        now = time.time()
        if self.rad and now < self.rad["land"]:
            return "Het rad draait nog."
        here = self.rad_players(now)
        if not here:
            return "Er staat nog niemand op het rad. Gasten zetten Ik doe mee aan op hun telefoon."
        last = self.rad["voter"] if self.rad else ""
        voter = random.choice([v for v in here if v != last] or here)
        others = [v for v in here if v != voter]
        random.shuffle(others)
        names = others[:RAD_NAMES - 1] + [voter]
        random.shuffle(names)
        self.rad = {"id": secrets.token_hex(4), "voter": voter, "name": self.names.get(voter, "Gast"),
                    "names": [self.names.get(v, "Gast") for v in names], "pick": names.index(voter),
                    "at": now, "land": now + RAD_SPIN_S, "rule": False}
        outs = self._rad_outcomes()
        self.rad["outs"], self.rad["oi"] = outs, random.randrange(len(outs))
        self._plan("rad", now)   # a spin by hand also starts the wait anew
        return ""

    def _rad_rule_turn(self, voter, now):
        r = self.rad
        return bool(r and r["voter"] == voter and now >= r["land"] and r["outs"][r["oi"]][0] == "Regel"
                    and not r["rule"])

    def rad_rule(self, voter: str, text: str) -> dict:
        """The guest who landed on "Regel" makes one; it stays on the screens."""
        if not self.rad_on or not self._rad_rule_turn(voter, time.time()):
            return {"ok": False, "msg": "Je mag nu geen regel maken."}
        text = _clean(text, RAD_RULE_LEN)
        if len(text) < 3:
            return {"ok": False, "msg": "Typ eerst je regel."}
        self.rad["rule"] = True
        self.rad_rules = (self.rad_rules + [{"id": secrets.token_hex(4), "name": self.rad["name"], "text": text}])[-RAD_RULES:]
        return {"ok": True, "msg": "Je regel staat op het scherm. Wie hem breekt, drinkt."}

    def rad_rule_del(self, rule_id: str = "") -> bool:
        """The host takes a rule off the screens ('' for all of them)."""
        n = len(self.rad_rules)
        self.rad_rules = [r for r in self.rad_rules if rule_id and r["id"] != rule_id]
        return len(self.rad_rules) != n

    # ---------- "Waarheid of durven" ----------
    def set_wod(self, on: bool):
        if on and not self.wod_on:
            self._solo("wod")
        self.wod_on = bool(on)
        self.wod = None
        self.wod_next = 0.0

    def wod_join(self, voter: str, name: str, join: bool) -> dict:
        """A guest signs up (or out): only those who signed up can be picked."""
        if not self.wod_on:
            return {"ok": False, "msg": "Waarheid of durven staat nu uit."}
        if join:
            self.names[voter] = _clean(name, 24) or self.names.get(voter) or "Gast"
            self.wod_in.add(voter)
            return {"ok": True, "msg": "Je doet mee. Wie aan de beurt is, kiest de Hub."}
        self.wod_in.discard(voter)
        if self.wod and self.wod["voter"] == voter and not self.wod["choice"]:
            self.wod = None   # picked, but not anymore
        return {"ok": True, "msg": "Je doet niet meer mee."}

    def wod_pick(self) -> str:
        """The host: the next player, at random among the guests who signed up and are here, those with the fewest
        turns tonight first, and not the same one twice in a row. '' when done, else why not."""
        if not self.wod_on:
            return "Zet Waarheid of durven eerst aan."
        now = time.time()
        here = [v for v in self.wod_in if now - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S]
        last = self.wod["voter"] if self.wod else ""
        if len(here) > 1:
            here = [v for v in here if v != last]
        if not here:
            return "Er doet nog niemand mee. Gasten zetten Ik doe mee aan op hun telefoon."
        least = min(self.wod_turns.get(v, 0) for v in here)
        voter = random.choice([v for v in here if self.wod_turns.get(v, 0) == least])
        self.wod_turns[voter] = self.wod_turns.get(voter, 0) + 1
        self.wod = {"id": secrets.token_hex(4), "voter": voter, "name": self.names.get(voter, "Gast"), "choice": "",
                    "text": "", "until": now + WOD_CHOOSE_S, "swapped": False, "done": None}
        self._plan("wod", now)   # a pick by hand also starts the wait anew
        return ""

    def _wod_card(self, kind):
        """A question or dare: the host's own first (until each had its turn), then the lists."""
        own = [o["text"] for o in self.cfg.get("wod_own", []) if o["kind"] == kind]
        pool = WOD_TRUTHS if kind == "truth" else WOD_DARES
        if self.cfg.get("spicy"):
            pool = pool + (WOD_TRUTHS_SPICY if kind == "truth" else WOD_DARES_SPICY)
        pool = own + [x for x in pool if x not in own]
        used = self.wod_used[kind]
        fresh_own = [x for x in own if x not in used]
        text = random.choice(fresh_own or [x for x in pool if x not in used] or pool)
        self.wod_used[kind] = (used + [text])[-max(1, len(pool) - 5):]
        return text

    # ---------- Rad van fortuin: the host's own fields ----------
    def _rad_outcomes(self):
        """The fields for one spin: the host's own, with the standard ones (or only the own ones, when chosen and
        there are at least 2). At most RAD_FIELDS, mixed, so the own ones don't sit in one clump."""
        own = [(o["label"], o["what"]) for o in self.cfg.get("rad_own", [])]
        if self.cfg.get("rad_own_only") and len(own) >= 2:
            outs = own[:RAD_FIELDS]
        else:
            own = own[:RAD_FIELDS - 4]   # always a few standard ones next to them
            outs = own + random.sample(RAD_OUTCOMES, min(len(RAD_OUTCOMES), RAD_FIELDS - len(own)))
        random.shuffle(outs)
        return outs

    def rad_own_add(self, label: str, what: str) -> str:
        """A field of the host's own. '' when done, else why not."""
        label, what = _clean(label, RAD_OWN_LABEL), _clean(what, RAD_OWN_WHAT)
        own = self.cfg.setdefault("rad_own", [])
        if len(label) < 2:
            return "Typ eerst wat er op het rad staat (2 tot 10 tekens)."
        if any(o["label"].lower() == label.lower() for o in own):
            return "Die staat er al op."
        if len(own) >= RAD_OWN_MAX:
            return f"Er staan er al {RAD_OWN_MAX}. Haal er eerst een paar weg."
        own.append({"id": secrets.token_hex(4), "label": label, "what": what or label})
        return ""

    def rad_own_del(self, own_id: str) -> bool:
        own = self.cfg.get("rad_own", [])
        keep = [o for o in own if o["id"] != own_id]
        self.cfg["rad_own"] = keep
        return len(keep) != len(own)

    def wod_own_add(self, kind: str, text: str) -> str:
        """The host's own question (truth) or dare. '' when done, else why not."""
        text = _clean(text, WOD_OWN_LEN)
        own = self.cfg.setdefault("wod_own", [])
        if kind not in ("truth", "dare"):
            return "Kies Waarheid of Durven."
        if len(text) < 3:
            return "Typ eerst een vraag of opdracht."
        if any(o["text"].lower() == text.lower() for o in own):
            return "Die staat er al in."
        if len(own) >= WOD_OWN_MAX:
            return f"Er staan er al {WOD_OWN_MAX}. Haal er eerst een paar weg."
        own.append({"id": secrets.token_hex(4), "kind": kind, "text": text})
        return ""

    def wod_own_del(self, own_id: str) -> bool:
        own = self.cfg.get("wod_own", [])
        keep = [o for o in own if o["id"] != own_id]
        self.cfg["wod_own"] = keep
        return len(keep) != len(own)

    def wod_choose(self, voter: str, choice: str) -> dict:
        """The guest picked: truth or dare, or "swap" for another one (once)."""
        w, now = self.wod, time.time()
        if not self.wod_live(now) or w["voter"] != voter:
            return {"ok": False, "msg": "Je bent nu niet aan de beurt."}
        if choice == "swap":
            if not w["choice"] or w["swapped"]:
                return {"ok": False, "msg": "Je kunt maar één keer wisselen."}
            w["swapped"], w["text"] = True, self._wod_card(w["choice"])
            return {"ok": True, "msg": "Gewisseld. Deze moet je doen."}
        if choice in ("done", "skip") and w["choice"] and not w["done"] and self.judges_itself():
            self.wod_verdict(choice == "done")   # "Ik speel mee": who did it says so
            return {"ok": True, "msg": f"Goed gedaan, +{WOD_POINTS} punten." if choice == "done" else "Overgeslagen."}
        if choice not in ("truth", "dare") or w["choice"]:
            return {"ok": False, "msg": "Je hebt al gekozen."}
        w.update(choice=choice, text=self._wod_card(choice), until=now + WOD_DO_S)
        return {"ok": True, "msg": "Kijk op het scherm."}

    def wod_verdict(self, ok: bool) -> bool:
        """The host: done (points) or skipped."""
        w = self.wod
        if not self.wod_live() or not w["choice"]:
            return False
        if ok:
            self.add_points(w["voter"], w["name"], WOD_POINTS, "wod")
        w["done"] = {"ok": bool(ok), "until": time.time() + WOD_SHOW_S}
        return True

    def wod_live(self, now=None) -> bool:
        """A turn is going on: choosing, or doing it, within its time."""
        w, now = self.wod, now or time.time()
        return bool(self.wod_on and w and not w["done"] and now < w["until"])

    # ---------- "Tekenen en raden" ----------
    def set_tek(self, on: bool):
        if on and not self.tek_on:
            self._solo("tek")
        self.tek_on = bool(on)
        self.tek = None
        self.tek_next = 0.0

    def tek_here(self, now=None) -> list:
        now = now or time.time()
        return [v for v in self.tek_in if now - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S]

    def tek_join(self, voter: str, name: str, join: bool) -> dict:
        """A guest wants to draw too (or not anymore)."""
        if not self.tek_on:
            return {"ok": False, "msg": "Tekenen en raden staat nu uit."}
        if join:
            self.names[voter] = _clean(name, 24) or self.names.get(voter) or "Gast"
            self.tek_in.add(voter)
            return {"ok": True, "msg": "Je doet mee. Wie tekent, kiest de Hub."}
        self.tek_in.discard(voter)
        if self.tek and self.tek["voter"] == voter and not self.tek["word"]:
            self.tek = None   # picked, but not anymore
        return {"ok": True, "msg": "Je tekent niet meer mee. Raden mag altijd."}

    def tek_phase(self, now=None) -> str:
        """choose, draw, done (the word is on the screens), or "" (nobody's turn)."""
        t, now = self.tek, now or time.time()
        if not (self.tek_on and t):
            return ""
        if t["done"]:
            return "done" if now < t["done"] else ""
        return ("draw" if t["word"] else "choose") if now < t["until"] else ""

    def tek_pick(self) -> str:
        """The next one to draw, at random among who signed up and is here: fewest turns first, never twice in a row.
        '' when done, else why not."""
        if not self.tek_on:
            return "Zet Tekenen en raden eerst aan."
        now = time.time()
        self._tek_settle(now)
        here, last = self.tek_here(now), self.tek["voter"] if self.tek else ""
        if len(here) > 1:
            here = [v for v in here if v != last]
        if not here:
            return "Er doet nog niemand mee. Gasten zetten Ik wil ook tekenen aan op hun telefoon."
        least = min(self.tek_turns.get(v, 0) for v in here)
        voter = random.choice([v for v in here if self.tek_turns.get(v, 0) == least])
        self.tek_turns[voter] = self.tek_turns.get(voter, 0) + 1
        options = random.sample([w for w in TEK_WORDS if w not in self.tek_used], 3)
        self.tek_used = (self.tek_used + options)[-(len(TEK_WORDS) - 30):]
        self.tek = {"id": secrets.token_hex(4), "voter": voter, "name": self.names.get(voter, "Gast"), "options": options,
                    "word": "", "start": now, "until": now + TEK_CHOOSE_S, "ink": [], "ink_n": 0, "tries": {}, "right": [],
                    "done": 0}
        self._plan("tek", now)
        return ""

    def tek_choose(self, voter: str, i) -> dict:
        t, now = self.tek, time.time()
        if self.tek_phase(now) != "choose" or t["voter"] != voter:
            return {"ok": False, "msg": "Je bent nu niet aan de beurt."}
        if isinstance(i, bool) or not isinstance(i, int) or not 0 <= i < len(t["options"]):
            return {"ok": False, "msg": "Kies een van de drie woorden."}
        t.update(word=t["options"][i], start=now, until=now + TEK_DRAW_S)
        return {"ok": True, "msg": ""}

    def tek_ink(self, voter: str, tid: str, at, items) -> dict:
        """New ink from who draws: items for the end of the log, of which the phone thinks it is `at` long. What came
        in before (an answer that got lost) is skipped. ["s", colour, width, x, y, ...] starts a line, ["p", x, y, ...]
        goes on with it, ["u"] takes the last line away and ["c"] all of them."""
        t = self.tek
        if self.tek_phase() != "draw" or t["voter"] != voter or t["id"] != tid:
            return {"ok": False, "over": True, "n": 0}
        ink = t["ink"]
        if isinstance(at, bool) or not isinstance(at, int) or not 0 <= at <= len(ink) or not isinstance(items, list):
            return {"ok": False, "n": len(ink)}
        for it in items[len(ink) - at:]:
            kind, nums = (it[0], it[1:]) if isinstance(it, list) and it else ("", [])
            if any(isinstance(x, bool) or not isinstance(x, int) for x in nums):
                kind = ""
            pen, pts = (nums[:2], nums[2:]) if kind == "s" else ([], nums)
            good = kind in ("u", "c") and not nums or kind in ("s", "p") and pts and len(pts) % 2 == 0 and \
                (kind == "p" or 0 <= pen[0] < TEK_COLORS and 0 <= pen[1] < TEK_WIDTHS)
            if not good or t["ink_n"] + len(nums) + 1 > TEK_INK_MAX:
                return {"ok": False, "full": bool(good), "n": len(ink)}
            ink.append([kind, *pen, *(max(0, min((TEK_W, TEK_H)[k % 2], x)) for k, x in enumerate(pts))])
            t["ink_n"] += len(nums) + 1
        return {"ok": True, "n": len(ink)}

    def tek_ink_from(self, tid: str, n: int) -> dict:
        """For the screens (and who draws, after a reload): the log from item n on."""
        t = self.tek
        if not (self.tek_on and t and t["id"] == tid):
            return {"id": "", "n": 0, "ink": []}
        return {"id": tid, "n": len(t["ink"]), "ink": t["ink"][max(0, n):]}

    def tek_guess(self, voter: str, name: str, text: str) -> dict:
        t, now = self.tek, time.time()
        name = _clean(name, 24) or self.names.get(voter) or "Gast"
        self.names[voter] = name
        if self.tek_phase(now) != "draw":
            return {"ok": False, "msg": "Er wordt nu niet getekend."}
        if t["voter"] == voter:
            return {"ok": False, "msg": "Jij tekent, dus jij mag niet raden."}
        if any(v == voter for v, _, _ in t["right"]):
            return {"ok": True, "msg": "Je had hem al goed."}
        if t["tries"].get(voter, 0) >= TEK_TRIES:
            return {"ok": False, "msg": "Je hebt genoeg geraden voor deze tekening."}
        t["tries"][voter] = t["tries"].get(voter, 0) + 1
        close = _tek_match(text, t["word"])
        if close < 1:
            return {"ok": False, "msg": "Je bent er bijna." if close >= .7 else "Nee, dat is het niet."}
        pts = int(100 - 75 * (now - t["start"]) / TEK_DRAW_S)
        total = self.add_points(voter, name, pts, "tek")
        t["right"].append((voter, name, pts))
        # Everyone with the guest page open has it: no need to wait for the clock.
        here = {v for v, at in self.guests_seen.items() if now - at < self.GUEST_ACTIVE_S}
        if here - {t["voter"]} <= {v for v, _, _ in t["right"]}:
            self._tek_finish(now)
        return {"ok": True, "msg": f"Goed! +{pts} punten.", "pts": total}

    def _tek_finish(self, now):
        t = self.tek
        t["done"] = now + TEK_SHOW_S
        if t["right"]:
            self.add_points(t["voter"], t["name"], min(100, TEK_DRAWER * len(t["right"])), "tek")

    def _tek_settle(self, now):
        """The time is up: the word on the screens and the points for who drew."""
        t = self.tek
        if self.tek_on and t and t["word"] and not t["done"] and now >= t["until"]:
            self._tek_finish(t["until"] if now - t["until"] < 5 else now)

    def tek_stop(self) -> bool:
        """The host takes the drawing off the screens."""
        if not self.tek_phase():
            return False
        self.tek["done"] = time.time() - 1
        return True

    def _tek_hint(self, now) -> str:
        """The word as lines; its first letter in the last 30 seconds."""
        w = self.tek["word"]
        return "".join(" " if c == " " else c if k == 0 and self.tek["until"] - now <= 30 else "_" for k, c in enumerate(w))

    # ---------- emoji's ----------
    # ---------- the fireplace ----------
    def hello(self, voter: str, name: str):
        """A guest told their name, before playing anything: enough for a stocking at the fire."""
        name = _clean(name, 24)
        if name:
            self.names[voter] = name

    def socks(self, now=None) -> list:
        """The names on the stockings: guests who had their page open in the last three hours, the newest 40."""
        now = time.time() if now is None else now
        return [n for v, n in self.names.items() if n and n != "Gast" and now - self.guests_seen.get(v, 0) < 3 * 3600][-40:]

    def toss(self, what: "Toss", voter: str, name: str, now=None, extra: str = "") -> dict:
        """A guest throws a log on the fire (self.logs) or sets off fireworks (self.rockets)."""
        self.hello(voter, name)
        return what.throw(voter, self.names.get(voter) or "Iemand", now, extra)

    def shoot(self, voter: str, name: str, wish=None, year: int = 0, now=None, color=None, shape=None) -> dict:
        """Fireworks with the guest's name, and one each of WISHES, SHELL_COLORS and SHELLS (their number) if they chose one. Enough guests at the same time
        get a finale together, a few seconds later so that others can still join."""
        now = time.time() if now is None else now
        pick = lambda i, of: of[i] if type(i) is int and 0 <= i < len(of) else None  # noqa: E731
        extra = (pick(wish, WISHES) or "").format(year=year)
        out = self.toss(self.rockets, voter, name, now, extra)
        if out["ok"]:
            self.rockets.items[-1] += [(pick(color, SHELL_COLORS) or (0, None))[1], (pick(shape, SHELLS) or ("", ""))[1]]
            self.shots = [x for x in self.shots if now - x[2] < TOGETHER_S + FINALE_WAIT_S and x[0] != voter] + [[voter, self.names.get(voter) or "Iemand", now]]
            self.rockets.items[-1].append(sum(now - x[2] < TOGETHER_S for x in self.shots))   # how many of them together: every next one is bigger
            last = max(self.finales.used.values(), default=0)
            if not self.finale_at and now - last >= FINALE_EVERY_S and sum(now - x[2] < TOGETHER_S for x in self.shots) >= TOGETHER:
                self.finale_at = now + FINALE_WAIT_S
        return out

    # Put ready for midnight: from half an hour before, one per guest, to change until the last ten seconds. They all go up as the year begins.
    READY_FROM_S, READY_SHUT_S, READY_ROOM = 1800, 10, 40

    def ready_at(self, now=None) -> float:
        """The midnight fireworks can be put ready for (its time), from half an hour before until five minutes after; otherwise 0."""
        now = time.time() if now is None else now
        year = time.localtime(now).tm_year
        at = next((m for m in (time.mktime((y, 1, 1, 0, 0, 0, 0, 0, -1)) for y in (year + 1, year)) if m - self.READY_FROM_S <= now <= m + 300), 0)
        if at != self.ready_for:
            self.ready, self.ready_for = {}, at
        return at

    def ready_open(self, now=None) -> bool:
        now = time.time() if now is None else now
        at = self.ready_at(now)
        return bool(at) and now < at - self.READY_SHUT_S

    def prepare(self, voter: str, name: str, wish=None, color=None, shape=None, off=False, now=None) -> dict:
        """A guest puts one ready, changes it, or takes it away again (off)."""
        if not self.ready_open(now):
            return {"ok": False, "msg": "Klaarzetten kan nu niet meer."}
        self.hello(voter, name)
        if off:
            self.ready.pop(voter, None)
        elif voter not in self.ready and len(self.ready) >= self.READY_ROOM:
            return {"ok": False, "msg": "Er staan al genoeg pijlen klaar. Steek de jouwe na middernacht af."}
        else:
            ok = lambda i, of: i if type(i) is int and 0 <= i < len(of) else None  # noqa: E731
            self.ready[voter] = [ok(wish, WISHES), ok(color, SHELL_COLORS), ok(shape, SHELLS)]
        return {"ok": True, "mine": self.ready.get(voter), "n": len(self.ready)}

    def ready_view(self, year: int, now=None) -> list:
        """For the screens, from two minutes before: [name, wish, hue, shape]. Not of a guest who was muted since."""
        now = time.time() if now is None else now
        at = self.ready_at(now)
        if not at or now < at - 120:
            return []
        return [[self.names.get(v) or "Iemand", "" if w is None else WISHES[w].format(year=year), None if c is None else SHELL_COLORS[c][1], "" if s is None else SHELLS[s][1]]
                for v, (w, c, s) in self.ready.items() if not self.muted(v)]

    READY_TELL = (30, 600), (15, 300), (5, 150)   # minutes before midnight, and how long after that it still makes sense (seconds)

    def ready_tell(self, now=None):
        """The screens say that it can be done: half an hour and a quarter before midnight across the whole screen, and once more in the island."""
        now = time.time() if now is None else now
        at = self.ready_at(now)
        if not at or self._screen_busy(now):
            return
        for mins, long in self.READY_TELL:
            if 0 <= now - (at - mins * 60) < long and self.ready_told != (at, mins):
                self.ready_told = (at, mins)
                small = f"Nog een {'half uur' if mins == 30 else 'kwartier'} tot {time.localtime(at).tm_year}" if mins > 5 else "Zet je vuurwerk klaar op je telefoon"
                self.mile = {"id": secrets.token_hex(4), "at": now, "kind": "ready", "n": mins, "small": small}

    def finale(self, now=None) -> dict:
        """For the screens: the finale, once it is time."""
        now = time.time() if now is None else now
        if self.finale_at and now >= self.finale_at:
            if self.finales.throw("all", [x[1] for x in self.shots][-8:], now)["ok"]:
                self.finales.items[-1].append(len(self.shots))   # the last eight names, and how many they are: the more, the bigger
            self.finale_at, self.shots = 0, []
        return self.finales.view(now)

    def emoji(self, voter: str, taps, now=None) -> dict:
        """taps: how often each of EMOJI was tapped since the last time. After EMO_TAPS the guest waits EMO_COOL_S; the rest
        is dropped. Returns the seconds still to wait (0: go on)."""
        now = time.time() if now is None else now
        if not self.cfg.get("emo_on"):
            return {"ok": False, "wait": 0}
        self.emo = [e for e in self.emo if now - e[2] < EMO_KEEP_S]
        used, at = self.emo_used.get(voter, (0, now))
        if now - at >= EMO_COOL_S:
            used = 0
        for i, n in enumerate(taps[:len(EMOJI)] if isinstance(taps, list) else []):
            for _ in range(min(n, EMO_TAPS) if type(n) is int else 0):
                if used >= EMO_TAPS or len(self.emo) >= EMO_ROOM:
                    break
                used, at = used + 1, now
                self.emo_n += 1
                self.emo_count += 1
                self.emo.append([self.emo_n, i, now])
        if len(self.emo_used) > 500:   # phones that left long ago
            self.emo_used = {v: x for v, x in self.emo_used.items() if now - x[1] < EMO_COOL_S}
        self.emo_used[voter] = (used, at)
        return {"ok": True, "wait": round(at + EMO_COOL_S - now, 1) if used >= EMO_TAPS else 0}

    # ---------- messages ----------
    def set_messages(self, on: bool):
        self.cfg["msg_on"] = bool(on)
        if not on:
            self.msgs = []

    def message(self, voter: str, name: str, text: str, photo: str = "", only_dj: bool = False) -> dict:
        """photo: the id of a photo the hub saved for this message ('' for none). only_dj: for the DJ page, not for
        the screens."""
        if not self.cfg.get("msg_on"):
            return {"ok": False, "msg": "Berichten sturen staat nu uit."}
        name = _clean(name, 24) or self.names.get(voter) or "Gast"
        text = clean_lines(text, MSG_MAX)
        if len(text) < 2 and not photo:
            return {"ok": False, "msg": "Typ eerst een berichtje."}
        now = time.time()
        wait = MSG_EVERY_S - (now - self.msg_last.get(voter, 0))
        if wait > 0:
            return {"ok": False, "msg": f"Even wachten: over {int(wait) + 1} seconden kun je weer een bericht sturen."}
        self.names[voter] = name
        self.msg_last[voter] = now
        self.msg_count += 1
        self.count_sent(voter, 1 if photo else 0)
        m = {"id": secrets.token_hex(4), "voter": voter, "name": name, "text": text, "photo": photo, "at": now}
        if not only_dj:   # wait: the host still has to approve it
            self._ha("bericht", name=name, text=text, photo=bool(photo), wait=not self.cfg.get("msg_auto"))
        if text:
            self.notes = (self.notes + [{**{k: m[k] for k in ("id", "name", "text", "at")}, "only": only_dj}])[-NOTES_MAX:]
        if only_dj:
            return {"ok": True, "msg": "Verstuurd. De DJ leest het."}
        if self.cfg.get("msg_auto"):
            self.shown.append({k: m[k] for k in ("id", "voter", "name", "text", "photo")})
            wait = len(self.shown) - 1 + (1 if self.msg_now else 0)
            return {"ok": True, "msg": "Verstuurd. " + ("Het staat zo op het scherm." if not wait
                                                       else f"Er {'is' if wait == 1 else 'zijn'} nog {wait} voor je: over ongeveer {wait * MSG_SHOW_S} seconden staat het op het scherm.")}
        self.msgs.append(m)
        self.msgs = self.msgs[-MSG_PENDING_MAX:]
        return {"ok": True, "msg": "Verstuurd. Het komt op het scherm zodra de host het goedkeurt."}

    # ---------- the DJ writes to the host; urgent: also to the helpers on the guest page ----------
    def dj_say(self, text: str, urgent: bool) -> str:
        """Returns what is wrong, or ""."""
        text = clean_lines(text, DJ_MSG_MAX)
        if not text:
            return "Typ eerst een bericht."
        if sum(1 for m in self.dj_msgs if not m["answer"]) >= 10:
            return "Er staan al 10 berichten open. Wacht tot de host antwoordt."
        self.dj_msgs = (self.dj_msgs + [{"id": secrets.token_hex(4), "text": text, "urgent": urgent, "at": time.time(),
                                         "answer": "", "by": []}])[-20:]
        return ""

    def dj_answer(self, msg_id: str, ok: bool, text: str = "") -> bool:
        """text: what the host typed (in the Android app's notification); the DJ sees it instead of "oké"."""
        m = next((m for m in self.dj_msgs if m["id"] == msg_id and not m["answer"]), None)
        if m:
            m["answer"] = "ok" if ok else "no"
            m["reply"] = clean_lines(text, DJ_MSG_MAX)
        return bool(m)

    def dj_coming(self, voter: str, msg_id: str) -> bool:
        """A helper is on the way. The host still sees the message, now with who comes."""
        name = self._helpers().get(voter)
        m = next((m for m in self.dj_msgs if m["id"] == msg_id and m["urgent"] and not m["answer"]), None)
        if not name or not m:
            return False
        if name not in m["by"]:
            m["by"].append(name)
        return True

    def _helpers(self) -> dict:
        """The phones with a helper's star: {voter: name}. The host's own phone too: that one also walks around."""
        return {v: self.names.get(v) or "Iemand" for v, lv in sp_hosts.stars(self.cfg).items() if sp_hosts.helps(lv)}

    def helpers_here(self) -> list:
        """The helpers (not the host) with the guest page open now: they see an urgent message right away."""
        t = time.time()
        return [self.names.get(v) or "Iemand" for v, lv in sp_hosts.stars(self.cfg).items()
                if lv & 3 in (1, 3) and t - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S]

    def dj_calls(self, voter: str) -> list:
        """The urgent messages this phone should see: only a helper's (or the host's), until someone comes or the host answers."""
        if voter not in self._helpers():
            return []
        return [{"id": m["id"], "text": m["text"], "ago": int(time.time() - m["at"])}
                for m in self.dj_msgs if m["urgent"] and not m["answer"] and not m["by"]]

    def approve(self, msg_id: str, ok: bool) -> bool:
        m = next((m for m in self.msgs if m["id"] == msg_id), None)
        if not m:
            return False
        self.msgs.remove(m)
        if ok:
            self.shown.append({"id": m["id"], "voter": m["voter"], "name": m["name"], "text": m["text"],
                               "photo": m.get("photo", "")})
        return True

    def msg_queue(self, voter: str) -> dict:
        """The message queue as one guest sees it: how many wait, where their own next one is, how many the host
        still has to approve. pos 0: theirs is on the screens now."""
        self._message_now(time.time())
        mine = [i + 1 for i, m in enumerate(self.shown) if m.get("voter") == voter]
        return {"total": len(self.shown) + (1 if self.msg_now else 0),
                "pos": 0 if self.msg_now and self.msg_now.get("voter") == voter else (mine[0] if mine else None),
                "pending": sum(1 for m in self.msgs if m["voter"] == voter)}

    def _message_now(self, now):
        """The message on the screens now; the next approved one when its time is up."""
        if self.msg_now and now >= self.msg_now["until"]:
            self.msg_now = None
        elif self.msg_now and self.voting(now):   # the vote comes first: this message gets its full time after it
            self.shown.insert(0, {k: v for k, v in self.msg_now.items() if k != "until"})
            self.msg_now = None
        if not self.msg_now and self.shown and not self.voting(now):   # the vote has the whole screen: messages wait
            m = self.shown.pop(0)
            self.msg_now = dict(m, until=now + MSG_SHOW_S)
        return self.msg_now

    # ---------- verzoeknummers ----------
    def set_requests(self, on: bool):
        self.cfg["req_on"] = bool(on)
        if not on:
            self.reqs = [r for r in self.reqs if r["state"] != "wait"]

    def _req_limits(self, voter: str, track: dict, coming, now) -> str:
        """Approved by itself: why not this one, for the guest. coming: [{title, artist}] of what plays and comes next."""
        mine = sorted(r["at"] for r in self.reqs if r["voter"] == voter and r["state"] in ("ok", "busy", "played") and now - r["at"] < 3600)
        most = int(self.cfg.get("req_max", 2) or 0)
        if most and len(mine) >= most:
            return f"Je hebt dit uur al {most} {'nummer' if most == 1 else 'nummers'} aangevraagd. Over {max(1, int((mine[-most] + 3600 - now) / 60) + 1)} minuten mag het weer."
        if self.cfg.get("req_clean") and track.get("explicit"):
            return "Dit nummer heeft grove taal. Kies een andere versie of een ander nummer."
        if track.get("secs", 0) > REQ_LONG_S:
            return "Dit nummer duurt te lang. Kies een korter nummer."
        key = lambda t: (_norm(t.get("title", "")), _norm(t.get("artist", "").split(",")[0]))   # noqa: E731
        k = key(track)
        if k in [key(t) for t in coming] or any(r["state"] in ("ok", "busy") and key(r) == k for r in self.reqs):
            return "Dat nummer speelt nu of komt er al aan."
        if any(h[0] == k and now - h[1] < REQ_AGAIN_S for h in self.heard):
            return "Dat nummer kwam net al langs. Kies een ander nummer."
        return ""

    def request(self, voter: str, name: str, track: dict, same=None, coming=None) -> dict:
        """track: {uri, title, artist} from the Hub's search. The host approves it; then it goes in the queue.
        coming: what plays and comes next, when the Hub approves by itself; then its limits count.
        same (DJ Mode): is this the song of that request? Asking for a song someone else asked for is a vote for it."""
        if not self.cfg.get("req_on"):
            return {"ok": False, "msg": "Verzoeknummers staan nu uit."}
        if not str(track.get("uri", "")).startswith(("spotify:track:", "itunes:")):   # itunes: in DJ Mode
            return {"ok": False, "msg": "Kies eerst een nummer."}
        if same and (r := next((r for r in self.reqs if r["state"] in ("wait", "ok") and same(r)), None)):
            if r["voter"] == voter:
                return {"ok": False, "msg": "Dat nummer heb je al aangevraagd."}
            r["votes"].add(voter)
            return {"ok": True, "msg": "Iemand vroeg dit al aan: jouw stem telt nu mee."}
        who = "DJ" if same else "host"
        if sum(1 for r in self.reqs if r["voter"] == voter and r["state"] == "wait") >= REQ_WAIT_MAX:
            return {"ok": False, "msg": f"Je hebt al genoeg verzoeken open staan. Wacht tot de {who} ze bekijkt."}
        now = time.time()
        wait = REQ_EVERY_S - (now - self.req_last.get(voter, 0))
        if wait > 0:
            return {"ok": False, "msg": f"Even wachten: over {int(wait) + 1} seconden kun je weer een nummer aanvragen."}
        if coming is not None and (why := self._req_limits(voter, track, coming, now)):
            return {"ok": False, "msg": why}
        name = _clean(name, 24) or self.names.get(voter) or "Gast"
        self.names[voter] = name
        self.req_last[voter] = now
        self.reqs.append({"id": secrets.token_hex(4), "voter": voter, "name": name, "uri": track["uri"],
                          "title": _clean(track.get("title", ""), 80), "artist": _clean(track.get("artist", ""), 80),
                          "art": str(track.get("art", ""))[:300], "at": now, "votes": set(), "state": "wait"})
        self.reqs = self.reqs[-REQ_KEEP:]
        self.count_sent(voter, 2)
        self._ha("verzoek", name=name, title=self.reqs[-1]["title"], artist=self.reqs[-1]["artist"])
        return {"ok": True, "msg": f"Aangevraagd. De {who} kijkt ernaar."}

    def wish_vote(self, voter: str, req_id: str) -> dict:
        """DJ Mode: a vote for someone else's request; a second tap takes it back."""
        r = next((r for r in self.reqs if r["id"] == req_id and r["state"] == "wait"), None)
        if not self.cfg.get("req_on") or not r or r["voter"] == voter:
            return {"ok": False, "msg": "Op dat nummer kun je nu niet stemmen."}
        r["votes"] ^= {voter}
        return {"ok": True, "msg": f"Gestemd op {r['title']}." if voter in r["votes"] else "Je stem is weg."}

    def wishes(self):
        """The requests still open, the most wanted first; equal ones in the order they came in."""
        return sorted((r for r in self.reqs if r["state"] == "wait"), key=lambda r: (-len(r["votes"]), r["at"]))

    def request_played(self, same):
        """The DJ plays a song someone asked for."""
        for r in self.reqs:
            if r["state"] in ("wait", "ok") and same(r):
                if not self.req_now:
                    self._req_playing(r)
                r["state"] = "played"

    def _req_playing(self, r):
        """A request plays now: the screens say whose song it is, and that guest's phone says it's theirs."""
        r["state"] = "played"
        self.req_count += 1
        self.req_now = {"id": r["id"], "voter": r["voter"], "name": r["name"], "title": r["title"], "artist": r["artist"],
                        "at": time.time()}

    def name_requests(self, upnext: list) -> list:
        """The next songs, with "by" (who asked for it) on every approved request. Each request counts once, so a song
        that is in the queue twice only gets the name twice when two guests asked for it. Spotify can swap a track for
        the same one on another album: then the id differs, and title and artist decide."""
        left, out = [r for r in list(self.reqs) if r["state"] == "ok"], []
        for t in upnext:
            same = [r for r in left if t.get("id") and r["uri"].endswith(":" + t["id"])] or \
                   [r for r in left if (r["title"], r["artist"]) == (_clean(t.get("title", ""), 80), _clean(t.get("artist", ""), 80))]
            t = {k: v for k, v in t.items() if k != "id"}
            if same:
                left.remove(same[0])
                t["by"] = same[0]["name"]
            out.append(t)
        return out

    def request_take(self, req_id: str):
        """The waiting request with this id, or None."""
        return next((r for r in self.reqs if r["id"] == req_id and r["state"] == "wait"), None)

    # ---------- a playlist for the games ----------
    def set_pool(self, name: str, tracks: list):
        """[{id, uri, title, artist}]: the playlist "Stem het volgende nummer" and bingo pick from."""
        seen, pool = set(), []
        for t in tracks:
            if t.get("id") and t.get("uri") and t.get("title") and t["id"] not in seen:
                seen.add(t["id"])
                pool.append({k: str(t.get(k, ""))[:200] for k in ("id", "uri", "title", "artist")})
                art = str(t.get("art") or "")   # for the screens' vote card; only a picture on the web
                if art.startswith("https://") and len(art) <= 300:
                    pool[-1]["art"] = art
                    big = str(t.get("big") or "")   # the vote shows it large on the screens
                    if big.startswith("https://") and len(big) <= 300:
                        pool[-1]["big"] = big
        self.pool, self.pool_name = pool, _clean(name, 80)
        self.next_recent = []
        if self.next_on:
            self._next_round()

    # ---------- "Stem het volgende nummer" ----------
    def set_next(self, on: bool) -> str:
        """'' when done, else why not (for the dashboard)."""
        if on and self.quiz_on:
            return "Zet eerst Raad het nummer uit: het stemmen laat zien welke nummers er komen."
        if on and len(self.pool) < NEXT_OPTIONS + 1:
            return f"Kies eerst een afspeellijst met minstens {NEXT_OPTIONS + 1} nummers."
        self.next_on = bool(on)
        self.next = None
        if on:
            self._next_round()
        return ""

    def _next_round(self):
        fresh = [t for t in self.pool if t["id"] not in self.next_recent and t["id"] != self.song]
        if len(fresh) < NEXT_OPTIONS:
            self.next_recent = []
            fresh = [t for t in self.pool if t["id"] != self.song]
        options = random.sample(fresh, min(NEXT_OPTIONS, len(fresh)))
        self.next_recent = (self.next_recent + [t["id"] for t in options])[-max(NEXT_OPTIONS, len(self.pool) // 2):]
        self.next = {"id": secrets.token_hex(4), "song": self.song, "options": options, "votes": {}, "queued": None,
                     "closed": False,   # closed: the time is up (with or without a winner)
                     "start": time.time() + NEXT_WAIT_S, "until": time.time() + NEXT_WAIT_S + NEXT_INTRO_S + NEXT_VOTE_S}

    def voting(self, now=None) -> bool:
        """The vote on the next song fills the screens now."""
        n, now = self.next, now or time.time()
        return bool(self.next_on and n and not n.get("closed") and n.get("start", 0) <= now < n.get("until", 0))

    def next_vote(self, voter: str, name: str, i: int) -> dict:
        n = self.next
        if not self.next_on or not n:
            return {"ok": False, "msg": "Stemmen op het volgende nummer staat nu uit."}
        if n["queued"] is not None or n.get("closed") or time.time() >= n.get("until", 0):
            return {"ok": False, "msg": "Het stemmen voor dit nummer is voorbij. Bij het volgende nummer kun je weer stemmen."}
        if not 0 <= i < len(n["options"]):
            return {"ok": False, "msg": "Kies een van de nummers."}
        if name:
            self.names[voter] = _clean(name, 24)
        n["votes"][voter] = i
        return {"ok": True, "msg": "Gestemd op " + n["options"][i]["title"] + "."}

    def _counts(self):
        n = self.next
        counts = [0] * len(n["options"])
        for i in n["votes"].values():
            counts[i] += 1
        return counts

    def next_due(self, left_s: float):
        """Called with how much of the song is left. Returns the winning track to put in the queue, once, or None."""
        n = self.next
        if not self.next_on or not n or n.get("closed") or n["song"] != self.song:
            return None
        if left_s > NEXT_QUEUE_LEFT_S and time.time() < n.get("until", 0):
            return None   # still voting: 15 seconds, or until shortly before the end of a short song
        n["closed"] = True             # the vote is over: off the screens, also when nobody voted
        if not n["votes"]:
            return None
        counts = self._counts()
        best = max(counts)
        win = random.choice([i for i, c in enumerate(counts) if c == best])   # a tie: chance decides
        n["queued"] = win
        for voter, i in n["votes"].items():
            if i == win:
                self.add_points(voter, self.names.get(voter, ""), NEXT_POINTS, "next")
        return n["options"][win]

    # ---------- Muziekbingo ----------
    def set_bingo(self, on: bool) -> str:
        """Start (new cards for everyone) or stop. '' when done, else why not."""
        if on:
            need = BINGO_SIZE * BINGO_SIZE
            if len(self.pool) < need:
                return f"Kies eerst een afspeellijst met minstens {need} nummers (nu {len(self.pool)})."
            self._solo("bingo")
            self.bingo_next = 0.0
            self.bingo = {"id": secrets.token_hex(4), "played": set(), "played_titles": set(), "cards": {},
                          "winners": [], "show": None, "covers": []}
            if self.song:
                self.bingo["played"].add(self.song)   # what plays now counts
                self._bingo_seen(self.song)
        else:
            self.bingo = None
        return ""

    def _bingo_seen(self, song_id: str, title: str = "") -> None:
        """A song from the playlist came by: its cover falls into the card on the screens (the last 16)."""
        t = next((t for t in self.pool if t["id"] == song_id or title and _norm(t["title"]) == _norm(title)), None)
        seen = self.bingo.setdefault("covers", [])
        if t and t["id"] not in [c[0] for c in seen]:
            self.bingo["covers"] = (seen + [(t["id"], t.get("art", ""))])[-16:]

    def _bingo_again(self, now, busy) -> None:
        """New cards by themselves after the first bingo: right away, or some minutes later (a second and third may follow)."""
        b = self.bingo
        if b and b["winners"] and self.cfg.get("bingo_auto") and now >= max(self.bingo_next, b["show"]["until"]) \
                and not busy and not self._screen_busy(now):
            self.set_bingo(True)

    def _played(self, t) -> bool:
        b = self.bingo
        return t["id"] in b["played"] or _norm(t["title"]) in b["played_titles"]

    def _card(self, voter):
        b = self.bingo
        if voter not in b["cards"]:
            b["cards"][voter] = random.sample(range(len(self.pool)), BINGO_SIZE * BINGO_SIZE)
        return [self.pool[i] for i in b["cards"][voter] if i < len(self.pool)]

    def bingo_claim(self, voter: str, name: str) -> dict:
        b = self.bingo
        if not b:
            return {"ok": False, "msg": "Er loopt nu geen bingo."}
        if any(w["voter"] == voter for w in b["winners"]):
            return {"ok": True, "msg": "Je had al bingo."}
        card = self._card(voter)
        marked = [self._played(t) for t in card]
        row = next((line for line in _lines(BINGO_SIZE) if all(marked[c] for c in line)), None)
        if not row:
            return {"ok": False, "msg": "Nog geen bingo: je hebt een hele rij, kolom of diagonaal nodig."}
        name = _clean(name, 24) or self.names.get(voter) or "Gast"
        self.names[voter] = name
        rank = len(b["winners"]) + 1
        pts = BINGO_POINTS[min(rank, len(BINGO_POINTS)) - 1]
        b["winners"].append({"voter": voter, "name": name})
        b.setdefault("won_at", time.time())
        if rank == 1 and self.cfg.get("bingo_auto"):
            self.bingo_next = time.time() + max(BINGO_SHOW_S + self.BREATH_S, 60 * self.cfg["bingo_auto"])
        b["show"] = {"name": name, "rank": rank, "until": time.time() + BINGO_SHOW_S,
                     "row": [{"title": card[c]["title"], "art": card[c].get("art", "")} for c in row]}
        total = self.add_points(voter, name, pts, "bingo")
        return {"ok": True, "msg": f"Bingo! Je bent nummer {rank}: +{pts} punten.", "pts": total}

    # ---------- what screens, phones and the dashboard see ----------
    # ---------- Home Assistant: what happens in the games and what guests send, as events ----------
    HA_GAMES = {"quiz": "raad_het_nummer", "year": "raad_het_jaar", "buzz": "snelle_ronde", "nooit": "ik_heb_nog_nooit",
                "trivia": "pubquiz", "wod": "waarheid_of_durven", "rad": "rad_van_fortuin",
                "tek": "tekenen_en_raden", "race": "pakjesrace", "pijl": "vuurpijl_op_scherp", "bingo": "bingo"}

    def _ha(self, kind, **data):
        self.ha_new = (self.ha_new + [(kind, data)])[-50:]

    def round_on(self, now=None) -> bool:
        """A round is on the screens now, its result too: then the host's phone keeps quiet for a moment."""
        now, b, d = now or time.time(), self.buzz, self.rad
        busy = lambda on, r: bool(on and r and now < r["reveal_until"])
        return (busy(self.quiz_on, self.round) or busy(self.year_on, self.yround) or busy(self.nooit_on, self.nooit)
                or busy(self.trivia_on, self.trivia) or bool(self.buzz_on and b and not b["ok"] and now < b["close_at"])
                or bool(self.rad_on and d and now < d["land"] + RAD_SHOW_S) or self.wod_live(now)
                or bool(self.tek_phase(now) or self.race_phase(now) or self.pijl_phase(now)))

    def ha_state(self, now) -> dict:
        """A snapshot of the games: a change between two looks (one a second) is an event, see ha_events."""
        # A round with a clock: (its id, is the time up). Off, or no round: None.
        clock = lambda on, r: (r["id"], now >= r["until"]) if on and r else None
        d, w, z, n, k = self.rad, self.wod, self.buzz, self.next, self.tek
        return {"games": self.games_on(), "quiz": clock(self.quiz_on, self.round), "year": clock(self.year_on, self.yround),
                "nooit": clock(self.nooit_on, self.nooit), "trivia": clock(self.trivia_on, self.trivia),
                "rad": (d["id"], now >= d["land"]) if self.rad_on and d else None,
                "rules": [r["id"] for r in self.rad_rules],
                "wod": (w["id"], bool(w["done"])) if self.wod_on and w else None,
                "tek": (k["id"], bool(k["done"])) if self.tek_on and k else None,
                "buzz": (z["id"], (z["who"] or {}).get("voter", ""), bool(z["ok"])) if self.buzz_on and z else None,
                "next": (n["id"], n["queued"] is not None) if self.next_on and n else None,
                "leader": self.top(1)[0][0] if self.scores else "", "req_now": (self.req_now or {}).get("id", "")}

    def ha_events(self, was: dict, now: dict) -> list:
        """[(type, data)] for what changed, with what the guests sent in between first."""
        out, self.ha_new = self.ha_new, []
        G = self.HA_GAMES
        out += [("spel_uit", {"game": G[g]}) for g in was["games"] if g not in now["games"]]
        out += [("spel_aan", {"game": G[g]}) for g in now["games"] if g not in was["games"]]
        new = lambda k: now[k] and (not was[k] or was[k][0] != now[k][0])       # another round than before
        # Its time is up now. Only for a round seen before: a question that is just replaced has no result.
        up = lambda k: now[k] and now[k][1] and was[k] and was[k][0] == now[k][0] and not was[k][1]
        for k in ("quiz", "year", "nooit", "trivia"):
            if new(k):
                q = {"nooit": self.nooit, "trivia": self.trivia}.get(k)
                out.append(("vraag", {"game": G[k], "question": ("Ik heb nog nooit " if k == "nooit" else "") + q["q"] if q else ""}))
        if up("quiz"):
            r = self.round
            out.append(("uitslag", {"game": G["quiz"], "answer": r["title"], "artist": r["artist"],
                                    "right": sum(1 for g in r["guesses"].values() if g["part"] == "title")}))
        if up("year"):
            out.append(("uitslag", {"game": G["year"], "answer": self.yround["year"], "answers": len(self.yround["guesses"])}))
        if up("nooit"):
            r = self._nooit_result()
            out.append(("uitslag", {"game": G["nooit"], "question": "Ik heb nog nooit " + self.nooit["q"], "percent": r["pct"], "answers": r["n"]}))
        if up("trivia"):
            t = self.trivia
            out.append(("uitslag", {"game": G["trivia"], "question": t["q"], "answer": self._trivia_right() or "", "answers": len(t["answers"]),
                                    "right": sum(1 for a in t["answers"].values() if self._trivia_ok(a))}))
        if new("rad"):
            out.append(("rad_draait", {}))
        if up("rad"):
            label, what = self.rad["outs"][self.rad["oi"]][:2]
            out.append(("rad_uitslag", {"name": self.rad["name"], "outcome": label, "text": what}))
        out += [("rad_regel", {"name": r["name"], "text": r["text"]}) for r in self.rad_rules if r["id"] not in was["rules"]]
        if new("wod"):
            out.append(("aan_de_beurt", {"game": G["wod"], "name": self.wod["name"]}))
        if up("wod"):
            out.append(("uitslag", {"game": G["wod"], "name": self.wod["name"], "done": self.wod["done"]["ok"]}))
        if new("tek"):
            out.append(("aan_de_beurt", {"game": G["tek"], "name": self.tek["name"]}))
        if up("tek") and self.tek["word"]:
            out.append(("uitslag", {"game": G["tek"], "name": self.tek["name"], "answer": self.tek["word"], "right": len(self.tek["right"])}))
        a, b = was["buzz"], now["buzz"]
        if b and b[1] and (not a or a[:2] != b[:2]):
            out.append(("buzzer", {"name": self.buzz["who"]["name"]}))
        if b and b[2] and a and a[0] == b[0] and not a[2]:
            out.append(("uitslag", {"game": G["buzz"], "name": self.buzz["ok"]["name"], "answer": self.buzz["title"]}))
        if new("next"):
            out.append(("stemmen_begint", {}))
        if up("next"):
            t = self.next["options"][self.next["queued"]]
            out.append(("stemmen_gekozen", {"title": t["title"], "artist": t["artist"]}))
        if now["leader"] and was["leader"] and now["leader"] != was["leader"]:   # not for the evening's first points
            out.append(("koploper", {"name": now["leader"]}))
        if now["req_now"] and now["req_now"] != was["req_now"]:
            q = self.req_now
            out.append(("verzoek_speelt", {"name": q["name"], "title": q["title"], "artist": q["artist"]}))
        return out

    def screen(self, now_ms: int):
        out, now = {}, now_ms / 1000
        told = self.pilot_told
        if told and now - told["at"] < 60:   # the host just switched the Automodus: the screens say so
            out["auto"] = {"on": told["on"], "at": int(told["at"] * 1000)}
        if self.bar_screen(now):
            out["bar"] = self.bar_screen(now)   # "Klaar voor Lars"
        out.update(self.pilot_screen(now))   # "Ronde 2 van 4", "Laatste ronde"
        if self.cfg.get("emo_on"):
            out["emo"] = {"n": self.emo_n, "set": EMOJI, "items": [e[:2] for e in self.emo if now - e[2] < EMO_KEEP_S]}
        if self.mile and now - self.mile["at"] < self.MILE_SHOW_S:
            out["mile"] = {k: self.mile[k] for k in ("id", "kind", "n", "small")}
        if self.req_now:
            q = self.req_now
            out["req_now"] = {"id": q["id"], "name": q["name"], "title": q["title"], "at": int(q["at"] * 1000)}
        if self.cfg.get("vote_on") and self.voters:
            out["votes"] = [len(self.voters), self.need()]
        r = self.round
        if self.quiz_on and r:
            if now < r["until"]:
                out["quiz"] = {"phase": "guess", "until": int(r["until"] * 1000), "id": r["id"],
                               "right": sum(1 for g in r["guesses"].values() if g["part"] == "title")}
            elif now < r["reveal_until"]:
                out["quiz"] = {"phase": "reveal", "until": int(r["reveal_until"] * 1000), "id": r["id"],
                               "title": r["title"], "artist": r["artist"], "top": self.top()}
        y = self.yround
        if self.year_on and y:
            self._year_close(now)
            if now < y["until"]:
                out["year"] = {"phase": "guess", "id": y["id"], "until": int(y["until"] * 1000), "n": len(y["guesses"])}
            elif now < y["reveal_until"]:
                out["year"] = {"phase": "reveal", "id": y["id"], "until": int(y["reveal_until"] * 1000),
                               "year": y["year"], "best": self._year_best()}
        z = self.buzz
        if self.buzz_on and z:
            if z["ok"] and now < z["ok"]["until"]:
                out["buzz"] = {"id": z["id"], "phase": "ok", "name": z["ok"]["name"], "title": z["title"], "pts": BUZZ_POINTS}
            elif self.buzz_live(now):
                out["buzz"] = {"id": z["id"], "phase": "who" if z["who"] else "open" if now >= z["open_at"] else "wait",
                               "name": z["who"]["name"] if z["who"] else "", "type": bool(z["who"] and z["who"].get("until")), "open_at": int(z["open_at"] * 1000),
                               "until": int(z["close_at"] * 1000)}
        m = self._message_now(time.time())
        if m:
            out["msg"] = {"id": m["id"], "name": m["name"].removesuffix(" (Host)"), "text": m["text"], "photo": m.get("photo", ""),
                          "host": m.get("voter") == "host", "co": sp_hosts.host_star(self.cfg) if m.get("voter") == "host" else sp_hosts.stars(self.cfg).get(m.get("voter"), 0), "queue": len(self.shown)}   # how many still wait for the screen after this one
        # "Stem het volgende nummer": the screens show the three songs and the votes; voting is on the guest page.
        n = self.next
        if self.next_on and n and now >= n.get("start", 0):
            out["next"] = {"id": n["id"], "queued": n["queued"], "closed": bool(n.get("closed")),
                           "until": int(n.get("until", 0) * 1000),
                           "options": [{"title": t["title"], "artist": t["artist"], "art": t.get("big") or t.get("art", ""), "votes": c}
                                       for t, c in zip(n["options"], self._counts())]}
        b = self.bingo
        if b:
            out["bingo"] = {"id": b["id"], "played": sum(1 for t in self.pool if self._played(t)),
                            "players": len(b["cards"]), "winners": len(b["winners"]), "covers": [c[1] for c in b.get("covers", [])]}
            if b["show"] and now < b["show"]["until"]:
                out["bingo"]["show"] = {"name": b["show"]["name"], "rank": b["show"]["rank"], "row": b["show"].get("row", []),
                                        "until": int(b["show"]["until"] * 1000)}
        d = self.rad
        if self.rad_on and d and now < d["land"] + RAD_SHOW_S:
            out["rad"] = {"id": d["id"], "phase": "spin" if now < d["land"] else "result", "names": d["names"],
                          "pick": d["pick"], "outcomes": [o[0] for o in d["outs"]], "oi": d["oi"],
                          "name": d["name"], "what": d["outs"][d["oi"]][1], "land": int(d["land"] * 1000)}
        if self.rad_on and self.rad_rules:
            out["rules"] = [{"name": r["name"], "text": r["text"]} for r in self.rad_rules]
        r = self.nooit
        if self.nooit_on and r:
            if now < r["until"]:
                out["nooit"] = {"id": r["id"], "phase": "ask", "q": r["q"], "until": int(r["until"] * 1000),
                                "n": len(r["answers"])}
            elif now < r["reveal_until"]:
                out["nooit"] = {"id": r["id"], "phase": "result", "q": r["q"], **self._nooit_result()}
        t = self.trivia
        self._trivia_settle(now)
        if self.trivia_on and t:
            if now < t["until"]:
                out["trivia"] = {"id": t["id"], "phase": "ask", "q": t["q"], "options": t["options"],
                                 "until": int(t["until"] * 1000), "n": len(t["answers"])}
            elif now < t["reveal_until"]:
                out["trivia"] = {"id": t["id"], "phase": "result", "q": t["q"], "options": t["options"], "n": len(t["answers"]),
                                 "right": self._trivia_right(), "answers": self._trivia_result(),
                                 "points": TRIVIA_POINTS if t["options"] else 0}
        if self.scores:   # who leads the evening: the screens play a short run when that changes
            out["leader"] = self.top(1)[0][0]
        w = self.wod
        if self.wod_on and w:
            if w["done"] and now < w["done"]["until"]:
                out["wod"] = {"id": w["id"], "phase": "done", "ok": w["done"]["ok"], "name": w["name"], "choice": w["choice"]}
            elif self.wod_live(now):
                out["wod"] = {"id": w["id"] + ("s" if w["swapped"] else ""), "phase": w["choice"] or "choose",
                              "name": w["name"], "text": w["text"], "until": int(w["until"] * 1000)}
        self._tek_settle(now)
        phase, t = self.tek_phase(now), self.tek
        if phase:
            out["tek"] = {"id": t["id"], "phase": phase, "name": t["name"], "until": int(t["until"] * 1000),
                          "n": len(t["right"]), "ink": len(t["ink"]), **({"hint": self._tek_hint(now)} if phase == "draw" else {}),
                          **({"word": t["word"], "right": [[n, p] for _, n, p in t["right"][:5]],
                              "points": min(100, TEK_DRAWER * len(t["right"]))} if phase == "done" else {})}
        race = self.race_screen(now)
        if race["id"]:
            out["race"] = race
        pijl = self.pijl_screen(now)
        if pijl["id"]:
            out["pijl"] = pijl
        if now < self.winner_until and self.scores:
            out["winner"] = {"until": int(self.winner_until * 1000), "top": self.top(), "kind": self.winner_kind}
        return out or None

    def guest(self, voter: str) -> dict:
        self.check_guest(voter)   # the names of the host and the helpers are kept free
        r, now = self.round, time.time()
        g = (r or {}).get("guesses", {}).get(voter, {})
        out = {"soon": self.pilot_guest(), "claim": self.claim_view(voter), "name_no": self.name_no.get(voter, ""), "vote_on": bool(self.cfg.get("vote_on")), "voted": voter in self.voters,
               "votes": [len(self.voters), self.need()],
               "quiz_on": self.quiz_on, "next_on": self.next_on, "name": self.names.get(voter, ""),
               "hosts": sp_hosts.marks(self.cfg), "co": sp_hosts.stars(self.cfg).get(voter, 0),
               "round": {"id": r["id"], "open": now < r["until"], "left": max(0, int(r["until"] - now)),
                         "done": g.get("part") == "title", "tries": g.get("tries", 0)} if r else None,
               "score": self.scores.get(voter, {}).get("pts", 0), "rank": self.rank(voter), "top": self.top(10),
               "msg_on": bool(self.cfg.get("msg_on")), "msg_auto": bool(self.cfg.get("msg_auto")),
               "emo": {"set": EMOJI, "taps": EMO_TAPS, "cool": EMO_COOL_S} if self.cfg.get("emo_on") else None,
               "photos_on": bool(self.cfg.get("photos_on", True)), "msg_queue": self.msg_queue(voter),
               "req_on": bool(self.cfg.get("req_on")), "req_auto": bool(self.cfg.get("req_auto")),
               **sp_rules.lines(sp_rules.clean(self.cfg.get("house_rules"))),   # the host's house rules, with their icons
               "wishes": [{"id": r["id"], "title": r["title"], "artist": r["artist"], "votes": len(r["votes"]) + 1,
                           "mine": voter in r["votes"]} for r in self.wishes() if r["voter"] != voter][:WISH_SHOW],
               "reqs": [{"title": r["title"], "artist": r["artist"], "state": r["state"], "votes": len(r["votes"]) + 1}
                        for r in self.reqs if r["voter"] == voter][-3:][::-1],
               "req_now": {"id": self.req_now["id"], "name": self.req_now["name"], "title": self.req_now["title"],
                           "artist": self.req_now["artist"], "mine": self.req_now["voter"] == voter} if self.req_now else None}
        y = self.yround
        if self.year_on and y:
            self._year_close(now)
            out["year"] = {"id": y["id"], "open": now < y["until"], "left": max(0, int(y["until"] - now + 0.99)),
                           "mine": y["guesses"].get(voter), "year": y["year"] if now >= y["until"] else None}
        z = self.buzz
        if self.buzz_on and z:
            out["buzz"] = {"id": z["id"], "type": bool(z["who"] and z["who"].get("until")), "wait": max(0, int(z["open_at"] - now + 0.99)), "done": not self.buzz_live(now),
                           "who": z["who"]["name"] if z["who"] else "", "me": bool(z["who"] and z["who"]["voter"] == voter),
                           "out": voter in z["out"]}
        out["year_on"], out["buzz_on"] = self.year_on, self.buzz_on
        out["nooit_on"], out["wod_on"], out["rad_on"] = self.nooit_on, self.wod_on, self.rad_on
        out["trivia_on"] = self.trivia_on
        if self.rad_on:
            d = self.rad
            out["rad_in"] = voter in self.rad_in
            # "Automatisch draaien": how long until the next spin (0: due, waiting for the screen or for players).
            auto = int(self.cfg.get("rad_auto", 0) or 0)
            out["rad_next"] = {"in": max(0, int(self.rad_next - now)), "players": len(self.rad_players(now))} \
                if auto and self.rad_next and not (d and now < d["land"] + RAD_SHOW_S) else None
            out["rad"] = {"id": d["id"], "name": d["name"], "me": d["voter"] == voter, "spinning": now < d["land"],
                          "what": d["outs"][d["oi"]][1], "rule": self._rad_rule_turn(voter, now)} if d else None
            out["rules"] = [{"name": r["name"], "text": r["text"]} for r in self.rad_rules]
        r = self.nooit
        # "Automatisch" at Ik heb nog nooit and Waarheid of durven: how long until the next round, between rounds only.
        if self.nooit_on and self.cfg.get("nooit_auto") and self.nooit_next and not (r and now < r["reveal_until"]):
            out["nooit_next"] = {"in": max(0, int(self.nooit_next - now))}
        t = self.trivia
        self._trivia_settle(now)
        if self.trivia_on and self.cfg.get("trivia_auto") and self.trivia_next and not (t and now < t["reveal_until"]):
            out["trivia_next"] = {"in": max(0, int(self.trivia_next - now))}
        if self.trivia_on and t:
            out["trivia"] = {"id": t["id"], "q": t["q"], "options": t["options"], "open": now < t["until"],
                             "left": max(0, int(t["until"] - now + 0.99)), "mine": t["answers"].get(voter),
                             **({} if now < t["until"] else {
                                 "result": self._trivia_result(), "right": self._trivia_right(),
                                 "mine_ok": self._trivia_ok(t["answers"][voter]) if voter in t["answers"] else None,
                                 "points": TRIVIA_POINTS if t["options"] else 0})}
        if self.wod_on and self.cfg.get("wod_auto") and self.wod_next and not self.wod_live(now):
            out["wod_next"] = {"in": max(0, int(self.wod_next - now)),
                               "players": sum(1 for v in self.wod_in if now - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S)}
        if self.nooit_on and r:
            out["nooit"] = {"id": r["id"], "q": r["q"], "open": now < r["until"], "left": max(0, int(r["until"] - now + 0.99)),
                            "mine": r["answers"].get(voter), "named": voter in r["named"],
                            "result": None if now < r["until"] else self._nooit_result()}
        if self.wod_on:
            w = self.wod
            out["wod_in"] = voter in self.wod_in
            out["wod"] = {"id": w["id"], "name": w["name"], "me": w["voter"] == voter, "choice": w["choice"],
                          "text": w["text"], "swapped": w["swapped"], "live": self.wod_live(now), "self": self.judges_itself(),
                          "left": max(0, int(w["until"] - now + 0.99)),
                          "done": w["done"]["ok"] if w["done"] else None} if w else None
        out.update(self.race_guest(voter, now))
        out.update(self.pijl_guest(voter, now))
        out["tek_on"] = self.tek_on
        if self.tek_on:
            self._tek_settle(now)
            phase, t = self.tek_phase(now), self.tek
            me = bool(t and t["voter"] == voter)
            out["tek_in"] = voter in self.tek_in
            if self.cfg.get("tek_auto") and self.tek_next and not phase:
                out["tek_next"] = {"in": max(0, int(self.tek_next - now)), "players": len(self.tek_here(now))}
            # The word is for who draws only, until the time is up.
            out["tek"] = {"id": t["id"], "phase": phase, "name": t["name"], "me": me, "left": max(0, int(t["until"] - now + 0.99)),
                          "options": t["options"] if me and phase == "choose" else None, "n": len(t["right"]),
                          "word": t["word"] if me or phase == "done" else "", "hint": self._tek_hint(now) if phase == "draw" else "",
                          "mine": next((p for v, _, p in t["right"] if v == voter), None)} if phase else None
        n = self.next
        if self.next_on and n and now >= n.get("start", 0):
            out["next"] = {"id": n["id"], "queued": n["queued"], "closed": bool(n.get("closed")), "mine": n["votes"].get(voter),
                           "left": max(0, int(n.get("until", 0) - time.time() + 0.99)),
                           "options": [{"title": t["title"], "artist": t["artist"], "art": t.get("art", ""), "votes": c}
                                       for t, c in zip(n["options"], self._counts())]}
        b = self.bingo
        if b:
            out["bingo"] = {"id": b["id"], "size": BINGO_SIZE, "won": any(w["voter"] == voter for w in b["winners"]),
                            "card": [{"title": t["title"], "artist": t["artist"], "art": t.get("art", ""), "played": self._played(t)}
                                     for t in self._card(voter)]}
        return out

    def admin(self) -> dict:
        b, plays = self.bingo, bool(self.cfg.get("host_plays"))   # the host plays along: no answers before the time is up
        return {"upnext": self.cfg.get("upnext", 3), "lyric_delay": self.cfg.get("lyric_delay", 0), "decor": self.cfg.get("decor", "auto"), "yearclock": self.cfg.get("yearclock", True), "rockets": bool(self.cfg.get("rockets")), "fire_on": bool(self.cfg.get("fire_on")), "fire_sound": self.cfg.get("fire_sound", True),
                "fire_socks": self.cfg.get("fire_socks", True), "fire_logs": self.cfg.get("fire_logs", True), "fire_full": bool(self.cfg.get("fire_full")),
                "lyrics_on": self.cfg.get("lyrics_on", True), "reveal_on": self.cfg.get("reveal_on", True),
                "nine_on": self.cfg.get("nine_on", True),
                "welcome_text": self.cfg.get("welcome_text", ""), "house_rules": [{**r, "ic": sp_rules.icon(r)} for r in sp_rules.clean(self.cfg.get("house_rules"))],
                "welcome_auto": self.cfg.get("welcome_auto", True), "welcome_every": self.cfg.get("welcome_every", 0), "miles_on": self.cfg.get("miles_on", True), "clean": bool(self.cfg.get("clean")),
                "sound_on": self.cfg.get("sound_on", True), "sound_vol": self.cfg.get("sound_vol", 50), "sound_loud": bool(self.cfg.get("sound_loud")),
                "sound_follow": self.cfg.get("sound_follow", True),
                "sound_screen": self.cfg.get("sound_screen", ""), "duck_on": self.cfg.get("duck_on", True),
                "tap_on": self.cfg.get("tap_on", True), "karaoke": bool(self.cfg.get("karaoke")), "vote_on": bool(self.cfg.get("vote_on")),
                "vote_needed": self.cfg.get("vote_needed", 3), "vote_need": self.need(), "votes": len(self.voters),
                "guests_here": sum(1 for t in self.guests_seen.values() if time.time() - t < self.GUEST_ACTIVE_S),
                "quiz_on": self.quiz_on, "top": self.top(20), "host_star": sp_hosts.admin_host(self.cfg, self.open_claims()), "cohosts_on": bool(self.cfg.get("cohosts_on")), "cohosts": sp_hosts.admin(self.cfg, self.open_claims()), "claims": self.claims_admin(), "people": sp_hosts.people(self.cfg, self.open_claims()), "host_roles": sp_hosts.extra_roles(self.cfg, sp_hosts.host(self.cfg)), "help_pin": str(self.cfg.get("help_pin") or ""), "bar": self.bar_admin(), "names_check": bool(self.cfg.get("names_check", True)), "guests": self.guest_list(),
                "history": self.history, "songs": self.songs, "msg_count": self.msg_count, "guests_total": len(self.names), "guest_ok": bool(self.cfg.get("guest_ok")),
                "artists": sorted(self.artists.items(), key=lambda kv: -kv[1])[:6],
                "year_on": self.year_on, "buzz_on": self.buzz_on,
                "buzz": {"who": self.buzz["who"]["name"] if self.buzz["who"] else "", "ok": bool(self.buzz["ok"]),
                         "open": time.time() >= self.buzz["open_at"], "live": self.buzz_live()}
                if self.buzz_on and self.buzz else None,
                "scores": [{"name": s["name"], "pts": s["pts"], "quiz": s.get("quiz", 0), "bingo": s.get("bingo", 0),
                            "next": s.get("next", 0), "year": s.get("year", 0), "buzz": s.get("buzz", 0),
                            "wod": s.get("wod", 0), "trivia": s.get("trivia", 0), "tek": s.get("tek", 0), "race": s.get("race", 0), "pijl": s.get("pijl", 0)} for s in sorted(self.scores.values(), key=lambda s: -s["pts"])[:20]],
                "winner_showing": time.time() < self.winner_until, "winner_kind": self.winner_kind,
                "msg_on": bool(self.cfg.get("msg_on")), "msg_auto": bool(self.cfg.get("msg_auto")),
                "emo_on": bool(self.cfg.get("emo_on")),
                "photos_on": bool(self.cfg.get("photos_on", True)), "album_show": self.cfg.get("album_show", "off"),
                "album_now": bool(self.cfg.get("album_now")), "album_n": self.album_n(), "album_days": self.album_days(),
                "album_day": self.cfg.get("album_day", ""),
                "msgs": [{"id": m["id"], "name": m["name"], "text": m["text"], "photo": m.get("photo", ""),
                          "ago": int(time.time() - m["at"])}
                         for m in self.msgs],
                "dj_msgs": [{"id": m["id"], "text": m["text"], "urgent": m["urgent"], "by": m["by"]} for m in self.dj_msgs if not m["answer"]],
                "msg_queue": len(self.shown) + (1 if self.msg_now else 0),
                "req_on": bool(self.cfg.get("req_on")), "req_auto": bool(self.cfg.get("req_auto")), "req_max": self.cfg.get("req_max", 2),
                "req_clean": bool(self.cfg.get("req_clean")), "req_theme": self.cfg.get("req_theme", "list"), "req_refuse": bool(self.cfg.get("req_refuse")),
                "req_themes": [[k, v[0]] for k, v in sp_wish.THEMES.items()],
                "reqs": [{"id": r["id"], "name": r["name"], "title": r["title"], "artist": r["artist"],
                          "ago": int(time.time() - r["at"])} for r in self.reqs if r["state"] == "wait"],
                "pool": {"name": self.pool_name, "size": len(self.pool)},
                "spicy": bool(self.cfg.get("spicy")),
                "wod_own": self.cfg.get("wod_own", []),
                "trivia_own": self.cfg.get("trivia_own", []),
                "rad_own": self.cfg.get("rad_own", []), "rad_own_only": bool(self.cfg.get("rad_own_only")),
                "rad_on": self.rad_on, "rad_players": len(self.rad_players()),
                "host_plays": plays, "self_judge": self.judges_itself(), "pilot": self.pilot_admin(self.can_vote()), "secret": plays and self.hides_song(),
                **{g + "_auto": int(self.cfg.get(g + "_auto", 0) or 0) for g in self.AUTO_GAMES},
                **{g + "_next": self._next_ms(g) for g in self.AUTO_GAMES},
                "rad": {"name": self.rad["name"], "what": self.rad["outs"][self.rad["oi"]][1],
                        "spinning": time.time() < self.rad["land"]} if self.rad_on and self.rad else None,
                "rad_rules": self.rad_rules,
                "nooit_on": self.nooit_on,
                "nooit": {"q": self.nooit["q"], "open": time.time() < self.nooit["until"], "n": len(self.nooit["answers"]),
                          **({} if time.time() < self.nooit["until"] else {"result": self._nooit_result()})}
                if self.nooit_on and self.nooit else None,
                "trivia_on": self.trivia_on,
                "trivia": {"q": self.trivia["q"], "open": time.time() < self.trivia["until"], "n": len(self.trivia["answers"]),
                           "right": None if plays and time.time() < self.trivia["until"] else self._trivia_right(),
                           **({} if time.time() < self.trivia["until"] else {"answers": self._trivia_result()})}
                if self.trivia_on and self.trivia else None,
                "wod_on": self.wod_on,
                "wod_players": sum(1 for v in self.wod_in if time.time() - self.guests_seen.get(v, 0) < self.GUEST_ACTIVE_S),
                "wod": {"name": self.wod["name"], "choice": self.wod["choice"], "text": self.wod["text"],
                        "live": self.wod_live(), "done": self.wod["done"]["ok"] if self.wod["done"] else None}
                if self.wod_on and self.wod else None,
                **self.race_admin(), **self.pijl_admin(),
                "tek_on": self.tek_on, "tek_players": len(self.tek_here()),
                # Not the word: the host plays along.
                "tek": {"name": self.tek["name"], "phase": self.tek_phase(), "n": len(self.tek["right"])} if self.tek_phase() else None,
                "next_on": self.next_on,
                "next": {"options": [t["title"] for t in self.next["options"]], "votes": self._counts(),
                         "queued": self.next["queued"]} if self.next_on and self.next else None,
                "bingo": {"players": len(b["cards"]), "played": sum(1 for t in self.pool if self._played(t)),
                          "winners": [w["name"] for w in b["winners"]]} if b else None}
