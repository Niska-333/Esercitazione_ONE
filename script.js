const radice = document.documentElement;

/* ---------- VERSIONE SENZA ANIMAZIONI ----------
   La scelta resta salvata nel browser; index.html la legge al caricamento. */
const bottoneAnimazioni = document.querySelector('.aiuto-animazioni');
const animazioniSpente = !radice.classList.contains('con-scroll');
bottoneAnimazioni.textContent = animazioniSpente ? 'Versione con animazioni' : 'Versione senza animazioni';
bottoneAnimazioni.hidden = matchMedia('(prefers-reduced-motion: reduce)').matches;   // già spente dal sistema
bottoneAnimazioni.addEventListener('click', () => {
  try { localStorage.setItem('senza-animazioni', animazioniSpente ? 'no' : 'si'); } catch { return; }
  location.reload();
});

/* ---------- MENU (schermi piccoli) ---------- */
const bottone = document.querySelector('.menu-bottone');
const menu = document.querySelector('.menu');

function apriMenu(aperto) {
  menu.classList.toggle('aperto', aperto);
  bottone.setAttribute('aria-expanded', aperto);
  bottone.setAttribute('aria-label', aperto ? 'Chiudi il menu' : 'Apri il menu');
}
bottone.addEventListener('click', () => apriMenu(!menu.classList.contains('aperto')));
menu.addEventListener('click', () => apriMenu(false));
addEventListener('keydown', e => { if (e.key === 'Escape') apriMenu(false); });

/* ---------- FRECCIA E COMPARSA DEI CONTENUTI ----------
   La posizione della freccia dipende solo da quanto si è scorso:
   tornando indietro la transizione si riavvolge.
   Anche foto e scritte appaiono seguendo lo scorrimento, quindi
   non restano mai indietro rispetto a chi scorre. */
const FINE_FRECCIA = .86;   // la freccia esce all'86% della corsa, poi la pagina resta ferma un attimo
const COMPARSA = .3;        // foto e scritte diventano nitide in questo tratto di schermo: più basso = più veloce
// Interessi: tutto appare da solo quando la freccia è a questo punto (1 = uscita);
// durata = millisecondi perché sia tutto nitido, ritardi compresi (vedi .insieme nel CSS)
const COMPARSA_INTERESSI = { avvio: .9, durata: 1100 };
// Cosa faccio e Altro: a che punto della freccia inizia la comparsa (1 = freccia uscita, massimo 1.16)
const COMPARSA_LAVORO = { titolo: .76, traElementi: .04, durata: .2 };
const COMPARSA_ALTRO = { titolo: .72, foto: .76, secondaRiga: .9, durata: .2 };
// Pause in millisecondi prima di poter continuare a scorrere
const SOSTA = 1000;         // scendendo: su Cosa faccio, sulle prime foto della galleria, sul video e su Altro
const SOSTA_SU = 500;       // salendo: in cima a ogni pagina, prima di passare a quella sopra

if (radice.classList.contains('con-scroll')) avviaScorrimento();

function avviaScorrimento() {
  const limita = n => Math.min(1, Math.max(0, n));
  const frecce = document.querySelectorAll('.freccia');
  const fila = document.querySelector('.galleria-fila');
  const finestra = document.querySelector('.galleria-finestra');
  const schede = [...fila.children];
  // La prima scena non ha freccia; la freccia numero i apre la scena i + 1
  const scene = [...document.querySelectorAll('.scena')].map((scena, i) => ({
    scena,
    corpo: scena.querySelector('.scena-corpo'),
    pagina: scena.querySelector('.scena-pagina'),
    freccia: frecce[i - 1],
    daDestra: frecce[i - 1]?.classList.contains('freccia-destra'),
    contenuti: [...scena.querySelectorAll('.appare')],
    inizio: []
  }));
  // Contenuti delle sezioni normali, senza freccia
  const liberi = [...document.querySelectorAll('.appare')].filter(e => !e.closest('.scena, .altro-prima'));
  const progetti = document.querySelector('.progetti');
  const scenaAltro = document.querySelector('.scena-altro');
  const altro = document.querySelector('.altro');
  const veloAltro = document.querySelector('.frecce-incrociate');
  const primaRiga = [...document.querySelectorAll('.altro-prima .appare')];
  const secondaRiga = [...document.querySelectorAll('.altro-seconda .appare')];
  let w, h, punta, corsaGalleria, prenotato = false;
  let nitida = 0;                                      // quando la pagina Interessi finisce di apparire

  function misura() {
    w = radice.clientWidth;
    h = frecce[0].offsetHeight;                        // altezza dello schermo
    punta = Math.min(w * .2, h * .22);                 // lunghezza della punta: più bassa = meno appuntita
    misuraFoto();
    corsaGalleria = fila.scrollWidth - finestra.clientWidth;
    radice.style.setProperty('--corsa-galleria', corsaGalleria + 'px');
    progetti.style.setProperty('--altezza', progetti.offsetHeight + 'px');
    evitaTagli();
    scene.forEach(s => {
      s.pagina.style.setProperty('--altezza', s.pagina.offsetHeight + 'px');
      if (!s.freccia) return;
      s.freccia.style.width = w + punta * 2 + 'px';
      s.freccia.style.clipPath = `polygon(0 0, ${w + punta}px 0, 100% 50%, ${w + punta}px 100%, 0 100%, ${punta}px 50%)`;
      // Contenuti già nel primo schermo della pagina: appaiono in ordine mentre passa la freccia
      const alto = s.pagina.getBoundingClientRect().top;
      s.inizio = s.contenuti.filter(e => e.getBoundingClientRect().top - alto < h * .95);
    });
    aggiorna();
  }

  // Quando la galleria si ferma, il bordo dello schermo non deve tagliare titolo o testo:
  // se succede la pagina si ferma un po' più in basso
  let aggiunta = 0;
  function evitaTagli() {
    const { pagina } = scene.at(-1);
    const alto = pagina.getBoundingClientRect().top;
    const taglio = pagina.offsetHeight - aggiunta - h;
    aggiunta = 0;
    pagina.querySelectorAll('h2, .interessi-testo').forEach(e => {
      const r = e.getBoundingClientRect();
      if (r.top - alto < taglio + 24 && r.bottom - alto > taglio) aggiunta = Math.ceil(r.bottom - alto - taglio);
    });
    pagina.style.setProperty('--aggiunta', aggiunta + 'px');
  }

  function aggiorna() {
    prenotato = false;
    fila.style.transform = `translateX(${-Math.min(corsaGalleria, avanzamentoGalleria())}px)`;
    scene.forEach(s => { if (s.freccia) aggiornaScena(s); });
    aggiornaAltro();
    liberi.forEach(e => {
      const fondo = 1 - (e.closest('section').getBoundingClientRect().bottom - h) / (h * COMPARSA);
      // La seconda riga di Altro, se si vede già a pagina ferma, non aspetta che si scorra
      const giaVisibile = secondaRiga.includes(e)
        && e.getBoundingClientRect().top - altro.getBoundingClientRect().top < h * .95;
      sfuma(e, Math.min(attesaAltro(e), giaVisibile ? 1 : Math.max(fondo, entrata(e))));
    });
  }

  function aggiornaScena({ scena, corpo, pagina, freccia, daDestra, contenuti, inizio }) {
    const corsa = scena.offsetHeight - corpo.offsetHeight;
    const tratto = limita(-scena.getBoundingClientRect().top / corsa);
    const p = limita(tratto / FINE_FRECCIA);           // avanzamento della freccia
    const coda = (w + punta) * (2 * p - 1);            // vertice della coda, in px dal lato di partenza

    freccia.style.visibility = p > 0 && p < 1 ? 'visible' : 'hidden';
    freccia.style.transform = daDestra
      ? `translateX(${-coda - punta}px) scaleX(-1)`
      : `translateX(${coda - punta}px)`;

    // La nuova pagina si vede solo dietro la coda
    // (la copre di 1px, per non lasciare un filo tra le due)
    const x = coda - punta + 1;
    const bordo = Math.min(0, x);
    const punti = [[bordo, 0], [x, 0], [coda + 1, h / 2], [x, h], [bordo, h]];
    pagina.style.clipPath = p === 1 ? 'none'
      : coda <= 0 ? 'inset(0 100% 0 0)'
      : `polygon(${punti.map(([px, py]) => `${daDestra ? w - px : px}px ${py}px`).join(', ')})`;

    // A fine pagina tutto deve essere nitido, anche ciò che resta in basso nello schermo
    const fondo = 1 - (pagina.getBoundingClientRect().bottom - h) / (h * COMPARSA);
    if (scena.contains(fila)) {
      const visibile = p >= COMPARSA_INTERESSI.avvio;
      if (visibile && !pagina.classList.contains('visibile')) nitida = performance.now() + COMPARSA_INTERESSI.durata;
      pagina.classList.toggle('visibile', visibile);
    }
    contenuti.forEach(elemento => {
      if (elemento.classList.contains('insieme')) return;
      const ordine = inizio.indexOf(elemento);
      const n = scena.contains(fila) ? comparsaFoto(elemento)
        // La scritta rossa e il titolo (0 e 1) appaiono insieme
        : ordine >= 0 ? limita((tratto / FINE_FRECCIA - COMPARSA_LAVORO.titolo
          - Math.min(4, Math.max(0, ordine - 1)) * COMPARSA_LAVORO.traElementi) / COMPARSA_LAVORO.durata)
        : Math.max(fondo, entrata(elemento));
      sfuma(elemento, n);
    });
  }

  /* Verso Altro le frecce entrano da entrambi i lati e si incontrano al centro:
     prima quelle trasparenti, poi quelle piene (la pagina Altro ritagliata) */
  function aggiornaAltro() {
    const p = avanzamentoAltro();
    const lunghezza = w / 2 + punta;                   // quanta strada fa ogni punta per chiudere lo schermo
    const trasparenti = lunghezza * limita(p / .6);
    const piene = lunghezza * limita((p - .4) / .6);

    veloAltro.style.visibility = p > 0 && p < 1 ? 'visible' : 'hidden';
    veloAltro.style.clipPath = frecceIncrociate(trasparenti);
    altro.style.clipPath = p >= 1 ? 'none' : frecceIncrociate(piene);
    primaRiga.forEach((e, i) => sfuma(e, comparsaAltro(p, i < 2 ? COMPARSA_ALTRO.titolo : COMPARSA_ALTRO.foto)));
  }

  // Un solo tracciato per le due frecce, così dove si incrociano la trasparenza non raddoppia
  function frecceIncrociate(x) {
    return `path("M${-punta} 0H${x - punta}L${x} ${h / 2}L${x - punta} ${h}H${-punta}Z`
      + `M${w + punta} ${h}H${w - x + punta}L${w - x} ${h / 2}L${w - x + punta} 0H${w + punta}Z")`;
  }

  // 1 = le frecce hanno riempito lo schermo; poi sale ancora un po' durante la sosta
  function avanzamentoAltro() {
    const corsa = scenaAltro.offsetHeight - altro.offsetHeight;
    return limita(-scenaAltro.getBoundingClientRect().top / corsa) / FINE_FRECCIA;
  }

  function comparsaAltro(p, inizia) { return limita((p - inizia) / COMPARSA_ALTRO.durata); }

  // La seconda riga di Altro aspetta la prima
  function attesaAltro(elemento) {
    const i = secondaRiga.indexOf(elemento);
    return i < 0 ? 1 : comparsaAltro(avanzamentoAltro(), COMPARSA_ALTRO.secondaRiga + i * .04);
  }

  // Quanto un elemento è entrato dal basso: da 0 a 1
  function entrata(elemento) {
    return limita((h * .97 - elemento.getBoundingClientRect().top) / (h * COMPARSA));
  }

  function sfuma(elemento, n) {
    n = limita(n);
    elemento.style.opacity = n;
    elemento.style.filter = n === 1 ? 'none' : `blur(${(1 - n) * 14}px)`;
  }

  // Le foto fuori dalla prima schermata appaiono entrando da destra:
  // sono nitide prima che la foto precedente arrivi al centro
  function comparsaFoto(elemento) {
    const f = finestra.getBoundingClientRect(), r = elemento.getBoundingClientRect();
    const spazio = Math.max(1, (f.width - r.width) / 2 - spazioFoto());
    return limita((f.right - r.left) / (Math.min(spazio, r.width) * .85));
  }

  function spazioFoto() { return parseFloat(getComputedStyle(fila).columnGap); }

  // Le foto occupano l'altezza che resta sotto il testo, così la pagina sta in una schermata.
  // Al massimo se ne vedono due intere (o quanto dice --colonne nel CSS)
  function misuraFoto() {
    const { pagina } = scene.at(-1);
    const testo = pagina.querySelector('.interessi-testo').getBoundingClientRect().bottom - pagina.getBoundingClientRect().top;
    const libera = h - testo - parseFloat(getComputedStyle(finestra.parentElement).paddingTop)
      - pagina.querySelector('.nota-tocco').offsetHeight - parseFloat(getComputedStyle(pagina).paddingBottom) + aggiunta;
    const larga = finestra.clientWidth, spazio = spazioFoto();
    const colonne = +getComputedStyle(schede[0]).getPropertyValue('--colonne');
    const massima = Math.max((larga - spazio) / 2, (larga + spazio) / 12 * colonne - spazio);
    const altezza = Math.floor(Math.max(105, Math.min(libera, massima * 400 / 556)));
    pagina.style.setProperty('--altezza-foto', altezza + 'px');
    scene.at(-1).contenuti.forEach(e => {
      const insieme = !schede.includes(e) || e.offsetLeft - schede[0].offsetLeft < larga;
      e.classList.toggle('insieme', insieme);
      if (insieme) e.style.opacity = e.style.filter = '';
    });
  }

  // Quanto si è scorso da quando la pagina della galleria si è fermata
  function avanzamentoGalleria() {
    const { corpo, pagina } = scene.at(-1);
    return Math.max(0, pagina.getBoundingClientRect().top - corpo.getBoundingClientRect().top);
  }

  // Con il tasto Tab la galleria si sposta fino alla foto selezionata
  fila.addEventListener('focusin', e => {
    if (radice.classList.contains('con-lente') || !e.target.matches(':focus-visible')) return;
    const f = finestra.getBoundingClientRect(), r = e.target.getBoundingClientRect();
    const inizio = inizioGalleria();
    const visibile = r.left >= f.left - 1 && r.right <= f.right + 1;
    // Se la pagina non è ancora aperta (o è già passata) prima ci si arriva
    if (visibile && scrollY >= inizio - 1 && scrollY <= inizio + corsaGalleria + 1) return;
    scorreUtente = false;
    scrollTo(0, inizio + Math.min(corsaGalleria, e.target.offsetLeft));
  });

  // Punto della pagina in cui la galleria inizia a spostarsi
  function inizioGalleria() {
    const { scena, corpo, pagina } = scene.at(-1);
    return scrollY + scena.getBoundingClientRect().top + scena.offsetHeight - corpo.offsetHeight + pagina.offsetHeight - h;
  }

  // Punti in cui ogni pagina è appena arrivata in cima allo schermo, dal basso verso l'alto
  function cime() {
    const alto = e => scrollY + e.getBoundingClientRect().top;
    return [
      alto(document.querySelector('.citazione')),
      alto(scenaAltro) + scenaAltro.offsetHeight - altro.offsetHeight,
      alto(document.querySelector('.prima-di-altro')),
      ...scene.filter(s => s.freccia).reverse().map(s => alto(s.scena) + s.scena.offsetHeight - s.corpo.offsetHeight)
    ];
  }

  /* Soste. Scendendo la pagina si blocca quando sono apparsi Cosa faccio, le prime
     foto della galleria e Altro, e quando si arriva al video; salendo, in cima a ogni pagina.
     I link del menu non si fermano. */
  let scorreUtente = false, precedente = scrollY, fineSosta;
  function controllaSoste() {
    const prima = precedente;
    precedente = scrollY;
    if (!scorreUtente || radice.matches('.con-sosta, .con-tenda')) return;
    const sale = scrollY < prima, inizio = inizioGalleria();
    const [, altroInCima, , , cosaFaccio] = cime();
    const fermata = sale
      ? cime().find(y => prima > y + 1 && scrollY <= y + 1)
      : [cosaFaccio, inizio, inizio + corsaGalleria, altroInCima].find(y => prima < y - 1 && scrollY >= y - 1);
    if (fermata === undefined) return;
    scrollTo({ top: fermata, behavior: 'instant' });
    precedente = fermata;
    radice.classList.add('con-sosta');
    addEventListener('touchmove', fermaDito, { passive: false });
    aggiorna();
    // Sulle prime foto si aspetta anche che finiscano di mettersi a fuoco
    const attesa = fermata === inizio ? Math.max(0, nitida - performance.now()) : 0;
    fineSosta = setTimeout(riparti, sale ? SOSTA_SU : SOSTA + attesa);
  }
  // Su alcuni telefoni il blocco nel CSS non basta a fermare il dito
  const fermaDito = e => { if (e.cancelable) e.preventDefault(); };
  function riparti() {
    clearTimeout(fineSosta);
    removeEventListener('touchmove', fermaDito);
    radice.classList.remove('con-sosta');
  }
  // Da tastiera ci si ferma solo con i tasti che scorrono: mai con Tab o con i comandi dei lettori di schermo
  const TASTI = ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' '];
  ['wheel', 'touchmove', 'pointerdown', 'keydown'].forEach(tipo => addEventListener(tipo, e => {
    scorreUtente = tipo !== 'keydown' || (TASTI.includes(e.key) && !e.ctrlKey && !e.altKey && !e.metaKey);
  }, { passive: true }));
  document.addEventListener('click', e => {
    if (!e.target.closest('a[href^="#"]')) return;
    scorreUtente = false;
    riparti();
  });

  addEventListener('scroll', () => {
    controllaSoste();
    if (!prenotato) { prenotato = true; requestAnimationFrame(aggiorna); }
  }, { passive: true });
  addEventListener('resize', misura);
  const osservatore = new ResizeObserver(misura);
  [...scene.map(s => s.pagina), progetti].forEach(e => osservatore.observe(e));
  misura();
}

/* ---------- TENDA ROSSA ----------
   Cliccando un'ancora o "Torna su": lo schermo diventa rosso, sotto si passa
   subito alla sezione scelta, poi le 6 strisce orizzontali si tirano su, partendo da quella in basso. */
const TENDA = { comparsa: 200, attesa: 250, striscia: 800, ritardo: 80 };   // millisecondi

if (radice.classList.contains('con-scroll')) avviaTenda();

function avviaTenda() {
  const tenda = document.querySelector('.tenda');
  const strisce = [...tenda.children];

  document.addEventListener('click', async e => {
    const link = e.target.closest('a[href^="#"]');
    if (!link || link.matches('.aiuto') || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (tenda.classList.contains('attiva')) return;

    // 1. Schermo rosso
    tenda.classList.add('attiva');
    radice.classList.add('con-tenda');
    await tenda.animate({ opacity: [0, 1] }, { duration: TENDA.comparsa, easing: 'ease-out' }).finished;

    // 2. Salto alla sezione, nascosto dal rosso
    const indirizzo = link.getAttribute('href');
    const arrivo = document.getElementById(indirizzo.slice(1));
    if (location.hash !== indirizzo) history.pushState(null, '', indirizzo);
    if (arrivo) arrivo.scrollIntoView({ behavior: 'instant' });
    else scrollTo({ top: 0, behavior: 'instant' });
    // Tastiera e lettori di schermo ripartono dal titolo della sezione (o dall'inizio della pagina)
    const titolo = arrivo ? arrivo.closest('.scena, .scena-altro, section').querySelector('h2') : document.querySelector('.pagina');
    titolo.tabIndex = -1;
    titolo.focus({ preventScroll: true });
    await new Promise(ok => setTimeout(ok, TENDA.attesa));
    radice.classList.remove('con-tenda');

    // 3. Le strisce si tirano su
    const salite = strisce.map((striscia, i) => striscia.animate(
      { transform: ['scaleY(1)', 'scaleY(0)'] },
      { duration: TENDA.striscia, delay: (strisce.length - 1 - i) * TENDA.ritardo, easing: 'cubic-bezier(.76, 0, .24, 1)', fill: 'forwards' }
    ));
    await Promise.all(salite.map(a => a.finished));
    tenda.classList.remove('attiva');
    salite.forEach(a => a.cancel());
  });
}

/* ---------- INGRANDIMENTO E VIDEO ---------- */
const lente = document.querySelector('.lente');
const lenteContenuto = document.querySelector('.lente-contenuto');
const videoPiccolo = document.querySelector('.scheda video');
let schedaAperta = null;

// Il video parte (senza audio) quando si vede e va in pausa quando esce dallo schermo
let videoVisibile = false;
function aggiornaVideo() {
  if (videoVisibile && !lente.open && !animazioniSpente) videoPiccolo.play().catch(() => {});
  else videoPiccolo.pause();
}
new IntersectionObserver(([voce]) => {
  videoVisibile = voce.isIntersecting;
  aggiornaVideo();
}, { threshold: .25 }).observe(videoPiccolo);

// Con il mouse: passaggio = colori, clic = ingrandimento.
// Con il tocco: un tocco = colori o bianco e nero, nella galleria due tocchi = ingrandimento.
const tocco = matchMedia('(hover: none), (max-width: 640px)');
const DOPPIO_TOCCO = 400;                              // millisecondi al massimo tra i due tocchi
let toccata = null, quando = 0;

document.querySelectorAll('.scheda').forEach(scheda => scheda.addEventListener('click', e => {
  if (!tocco.matches || e.detail === 0) return apriLente(scheda);   // detail 0 = tasto Invio
  if (toccata === scheda && e.timeStamp - quando < DOPPIO_TOCCO) {
    toccata = null;
    scheda.classList.add('a-colori');
    apriLente(scheda);
  } else {
    toccata = scheda;
    quando = e.timeStamp;
    scheda.classList.toggle('a-colori');
  }
}));
document.querySelectorAll('.tappa-foto, .progetto-foto').forEach(foto => foto.addEventListener('click', () => {
  if (tocco.matches) foto.classList.toggle('a-colori');
}));

function apriLente(scheda) {
  const originale = scheda.querySelector('.foto-colore, video');
  const grande = originale.cloneNode();
  grande.removeAttribute('class');
  schedaAperta = scheda;

  if (originale === videoPiccolo) {
    grande.controls = true;
    grande.setAttribute('aria-label', 'Video: Ciò che si vede e ciò che si sente');
    grande.muted = false;                              // da grande si sente anche l'audio
    grande.preload = 'auto';
    grande.currentTime = videoPiccolo.currentTime;     // riprende dal punto in cui era
  } else {
    grande.alt = scheda.querySelector('img').alt;
  }
  const misure = scheda.querySelector('img, video');
  grande.style.setProperty('--formato', misure.getAttribute('width') / misure.getAttribute('height'));
  lenteContenuto.replaceChildren(grande);
  radice.classList.add('con-lente');
  lente.showModal();
  aggiornaVideo();
  if (originale === videoPiccolo) grande.play().catch(() => {});
  animaLente(1);
}

// Dalla scheda al centro dello schermo (verso 1) e ritorno (verso -1)
function animaLente(verso) {
  const grande = lenteContenuto.firstElementChild;
  const opzioni = { duration: verso > 0 ? 450 : 280, easing: 'cubic-bezier(.22, 1, .36, 1)', direction: verso > 0 ? 'normal' : 'reverse', fill: 'both' };
  const sfondo = lente.animate({ backgroundColor: ['rgb(0 0 0 / 0)', 'rgb(0 0 0 / .8)'] }, opzioni);
  if (animazioniSpente) { sfondo.finish(); return sfondo.finished; }
  const da = schedaAperta.getBoundingClientRect(), a = grande.getBoundingClientRect();
  const dx = da.left + da.width / 2 - a.left - a.width / 2;
  const dy = da.top + da.height / 2 - a.top - a.height / 2;
  grande.animate({
    transform: [`translate(${dx}px, ${dy}px) scale(${da.width / a.width})`, 'none'],
    opacity: [0, 1]
  }, opzioni);
  return sfondo.finished;
}

let inChiusura = false;
async function chiudiLente() {
  if (inChiusura || !lente.open) return;
  inChiusura = true;
  const grande = lenteContenuto.firstElementChild;
  if (grande.matches('video')) {
    grande.pause();
    videoPiccolo.currentTime = grande.currentTime;     // e il piccolo continua da qui
  }
  await animaLente(-1);
  lente.close();
  lente.getAnimations().forEach(a => a.cancel());
  lenteContenuto.replaceChildren();
  radice.classList.remove('con-lente');
  inChiusura = false;
  aggiornaVideo();
}

// Si chiude con la X, con Esc o cliccando ovunque fuori dalla foto
lente.addEventListener('click', e => { if (!e.target.closest('.lente-contenuto > *')) chiudiLente(); });
lente.addEventListener('cancel', e => { e.preventDefault(); chiudiLente(); });

/* ---------- ANIMAZIONE INIZIALE ----------
   1. iniziali al centro (E allo specchio + N)
   2. la E si gira dritta
   3. si allargano fino a scrivere Eleonora Nobili
   4. le due parole si separano
   5. tra loro si apre la pagina, che le spinge fuori dallo schermo
   Le durate sono in millisecondi. */
const TEMPI = { iniziali: 900, giro: 600, scrittura: 900, pausa: 500, separazione: 700, apertura: 1200 };
const CURVA = 'cubic-bezier(.76, 0, .24, 1)';

if (radice.classList.contains('con-intro')) avviaIntro();

async function avviaIntro() {
  const intro = document.querySelector('.intro');
  const pagina = document.querySelector('.pagina');
  const foto = document.querySelector('.hero-foto');
  const nome = document.querySelector('.hero h1');
  const [parolaSx, parolaDx] = intro.querySelectorAll('.intro-parola');
  const animazioni = [];
  let finita = false;

  const attendi = ms => new Promise(ok => setTimeout(ok, ms));
  const anima = (elemento, fotogrammi, durata, opzioni = {}) => {
    const a = elemento.animate(fotogrammi, { duration: durata, easing: CURVA, fill: 'both', ...opzioni });
    a.finished.catch(() => {});   // se l'intro viene saltata le animazioni sono annullate
    animazioni.push(a);
    return a.finished;
  };

  const chiudi = () => {
    if (finita) return;
    finita = true;
    radice.classList.remove('con-intro');
    animazioni.forEach(a => a.cancel());
    history.scrollRestoration = 'auto';
    ['click', 'keydown'].forEach(e => removeEventListener(e, chiudi));
  };

  // Un clic o un tasto saltano l'intro
  ['click', 'keydown'].forEach(e => addEventListener(e, chiudi));
  history.scrollRestoration = 'manual';
  scrollTo(0, 0);

  try {
    // Aspetta font e foto, ma mai più di 3 secondi
    await Promise.race([
      Promise.all([document.fonts.load('800 30px "National Park"', 'EN'), foto.decode().catch(() => {})]),
      attendi(3000)
    ]);
    if (finita) return;

    // 1. Iniziali
    intro.classList.add('pronta');
    anima(intro, { color: ['#333333', '#F5F5F5'] }, 400, { easing: 'ease-out' });
    await attendi(TEMPI.iniziali);
    if (finita) return;

    // 2. La E si gira
    await anima(intro.querySelector('.intro-specchio'), { transform: ['scaleX(-1)', 'scaleX(1)'] }, TEMPI.giro);
    await attendi(150);
    if (finita) return;

    // 3. Il nome si scrive
    const scrittura = [...intro.querySelectorAll('.intro-resto')].map(resto =>
      anima(resto, { width: ['0px', resto.scrollWidth + 'px'] }, TEMPI.scrittura));
    scrittura.push(anima(parolaDx, { marginLeft: ['.08em', '.28em'] }, TEMPI.scrittura));
    await Promise.all(scrittura);
    await attendi(TEMPI.pausa);
    if (finita) return;

    // 4. Le parole si separano
    const w = radice.clientWidth;
    const h = innerHeight;
    const aria = 24;                                   // distanza tra parole e pagina
    const sx = parolaSx.getBoundingClientRect();
    const dx = parolaDx.getBoundingClientRect();
    const varco = Math.min(w * .14, w / 2 - Math.max(sx.width, dx.width) - 16);
    const bordoSx = w / 2 - varco;                     // fine della parola sinistra
    const bordoDx = w / 2 + varco;                     // inizio della parola destra
    const sposta = x => `translateX(${x}px)`;
    await Promise.all([
      anima(parolaSx, { transform: [sposta(0), sposta(bordoSx - sx.right)] }, TEMPI.separazione),
      anima(parolaDx, { transform: [sposta(0), sposta(bordoDx - dx.left)] }, TEMPI.separazione)
    ]);
    if (finita) return;

    // 5. La pagina si apre
    const lato = Math.max(0, bordoSx + aria);
    const sotto = pagina.offsetHeight - h;             // parte di pagina oltre lo schermo
    await Promise.all([
      anima(pagina, { clipPath: [
        `inset(${h / 2}px ${lato}px ${sotto + h / 2}px ${lato}px)`,
        `inset(0px 0px ${sotto}px 0px)`
      ] }, TEMPI.apertura),
      anima(parolaSx, { transform: [sposta(bordoSx - sx.right), sposta(-aria - sx.right)] }, TEMPI.apertura),
      anima(parolaDx, { transform: [sposta(bordoDx - dx.left), sposta(w + aria - dx.left)] }, TEMPI.apertura),
      anima(foto, { transform: ['scale(1.15)', 'scale(1)'] }, TEMPI.apertura),
      anima(nome, { transform: ['translateY(100%)', 'translateY(0)'] }, 700, { delay: TEMPI.apertura - 600, easing: 'cubic-bezier(.22, 1, .36, 1)' })
    ]);
  } catch (errore) {
    if (errore.name !== 'AbortError') console.error(errore);
  } finally {
    chiudi();
  }
}
