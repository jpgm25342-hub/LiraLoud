import { useStore } from '@nanostores/preact';
import { $idiomaActual, t } from '../../i18n';
import { IDIOMAS_OCR_CATALOGO } from './ocrPure';
import {
  $ocrState, abrirModalRangoOCR, cambiarIdiomaOCR, cerrarModalOCRDecision,
  ignorarYEntrarAlPDF, seleccionarOpcionOCR, toggleOcrAltaPrecision,
} from './ocrStore';

export function OcrDecisionModal() {
  useStore($idiomaActual);
  const estado = useStore($ocrState);

  return (
    <div
      id="modal-ocr-decision"
      data-v3-modal="true"
      className="overlay-bloqueante modal-ocr-overlay"
      style={{ display: estado.modalDecisionAbierto ? 'flex' : 'none' }}
      onClick={(e) => { if (e.target === e.currentTarget) cerrarModalOCRDecision(); }}
    >
      <div className="modal-ocr-card" onClick={(e) => e.stopPropagation()}>
        <div className="ocr-modal-header">
          <span className="ocr-modal-icon-badge">
            <svg className="lira-svg-icon" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" />
            </svg>
          </span>
          <div>
            <h3 className="ocr-modal-title" data-i18n="ocr-dec-titulo">Documento Escaneado Detectado</h3>
            <span className="ocr-modal-subtitle" data-i18n="ocr-dec-sub">Tu archivo contiene páginas en imagen sin texto digital incrustado</span>
          </div>
        </div>

        <p className="ocr-modal-desc" data-i18n="ocr-dec-desc">
          Para habilitar el <b>karaoke visual</b> y la <b>lectura por voz</b>, es necesario extraer el texto mediante RapidOCR. ¿Cómo prefieres procesarlo?
        </p>

        <div className="ocr-decision-options">
          <button type="button" className="ocr-decision-btn" onClick={() => void seleccionarOpcionOCR('batch')}>
            <span className="ocr-decision-icon">
              <svg className="lira-svg-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
              </svg>
            </span>
            <div>
              <div className="ocr-decision-title">
                <span data-i18n="ocr-dec-opt1-titulo">Procesar todo el documento ahora</span>
                <span className="ocr-decision-badge" data-i18n="ocr-dec-recomendado">Recomendado</span>
              </div>
              <div className="ocr-decision-desc" data-i18n="ocr-dec-opt1-desc">
                Escaneará todas las páginas en segundo plano para una lectura fluida e instantánea.
              </div>
            </div>
          </button>

          <button type="button" className="ocr-decision-btn" onClick={abrirModalRangoOCR}>
            <span className="ocr-decision-icon">
              <svg
                className="lira-svg-icon svg-icon-rango-paginas"
                viewBox="0 0 2048 2048"
                preserveAspectRatio="xMidYMid meet"
                aria-hidden="true"
                xmlns="http://www.w3.org/2000/svg"
              >
                <g transform="translate(0,2048) scale(0.1,-0.1)" fill="currentColor" stroke="none">
                  <path d="M2093 14686 c-137 -34 -267 -132 -330 -252 -68 -128 -63 125 -63 -3094 0 -1964 4 -2930 11 -2960 40 -175 204 -339 379 -379 63 -15 4107 -15 4170 0 169 39 318 181 373 354 l22 70 0 2360 c0 2320 0 2361 -20 2399 -12 25 -286 308 -745 767 -632 633 -730 728 -766 738 -63 17 -2960 14 -3031 -3z m2757 -904 c0 -424 3 -518 15 -567 43 -163 171 -284 335 -315 31 -6 258 -10 551 -10 l499 0 0 -2205 c0 -2446 6 -2251 -65 -2281 -51 -21 -3969 -21 -4020 0 -71 30 -65 -237 -65 2936 0 2519 2 2864 15 2890 33 65 -75 60 1397 60 l1338 0 0 -508z m1006 -369 l106 -113 -351 0 c-318 0 -350 1 -353 17 -2 9 -2 170 0 357 l3 341 244 -245 c135 -135 293 -296 351 -357z" />
                  <path d="M3535 12065 c-83 -22 -145 -107 -145 -200 0 -53 44 -131 91 -162 l43 -28 985 -3 c683 -2 997 0 1023 8 139 40 183 225 80 333 -63 66 12 62 -1057 64 -786 2 -979 -1 -1020 -12z" />
                  <path d="M2832 11278 c-59 -13 -126 -78 -142 -138 -26 -96 15 -191 102 -234 l52 -26 1336 0 1337 0 44 23 c163 86 133 331 -46 376 -57 14 -2619 14 -2683 -1z" />
                  <path d="M2832 10488 c-59 -13 -126 -78 -142 -138 -23 -85 12 -181 82 -227 l42 -28 1350 -3 1351 -2 45 22 c58 30 99 88 106 154 11 90 -28 163 -110 207 l-41 22 -1320 1 c-773 1 -1338 -3 -1363 -8z" />
                  <path d="M2788 9680 c-79 -42 -122 -142 -99 -227 16 -63 51 -106 104 -132 43 -21 51 -21 850 -21 706 0 812 2 845 15 83 35 126 106 120 200 -4 68 -26 107 -85 153 l-36 27 -831 2 c-809 2 -832 2 -868 -17z" />
                  <path d="M8157 14684 c-32 -7 -83 -26 -115 -41 -76 -37 -189 -150 -225 -226 -60 -125 -57 67 -57 -3082 0 -3164 -4 -2938 57 -3065 32 -67 148 -185 219 -222 115 -62 -25 -58 2204 -58 2241 0 2088 -4 2211 61 105 56 195 162 241 284 l23 60 3 2365 c2 2181 1 2369 -14 2410 -14 38 -130 159 -748 777 -631 632 -736 733 -771 742 -28 8 -497 11 -1505 10 -1220 -1 -1475 -3 -1523 -15z m2755 -916 c4 -585 3 -571 77 -685 46 -72 125 -135 207 -166 58 -22 70 -22 587 -25 l527 -3 0 -2212 c0 -2029 -1 -2214 -16 -2236 -38 -54 73 -51 -2054 -51 -2138 0 -2018 -3 -2055 54 -15 23 -17 240 -16 2896 1 1872 5 2878 11 2890 5 10 22 28 36 39 l27 21 1333 0 1333 0 3 -522z m768 -113 l355 -355 -358 0 -357 0 0 355 c0 195 1 355 3 355 1 0 162 -160 357 -355z" />
                  <path d="M8886 12065 c-55 -19 -87 -45 -114 -91 -19 -33 -22 -51 -20 -111 3 -62 7 -76 34 -110 16 -21 50 -48 74 -60 l44 -23 1336 0 1336 0 44 23 c24 12 58 39 74 60 29 36 31 45 31 116 0 65 -4 83 -24 113 -30 44 -79 77 -128 89 -21 5 -623 8 -1343 8 -1095 0 -1311 -2 -1344 -14z" />
                  <path d="M8902 11280 c-55 -13 -108 -55 -132 -105 -33 -68 -26 -160 16 -212 17 -21 50 -48 74 -60 l44 -23 1333 0 c1181 0 1338 2 1371 15 151 64 167 273 27 360 l-48 30 -1326 2 c-729 0 -1341 -2 -1359 -7z" />
                  <path d="M8902 10489 c-51 -11 -110 -55 -133 -101 -17 -33 -20 -55 -17 -109 3 -58 8 -74 34 -106 17 -21 48 -48 70 -60 l39 -23 1340 0 c1283 0 1342 1 1380 19 78 36 115 95 115 183 0 97 -66 178 -162 197 -60 12 -2610 13 -2666 0z" />
                  <path d="M8865 9686 c-42 -18 -92 -73 -106 -114 -6 -19 -9 -61 -7 -93 5 -71 40 -122 108 -156 l44 -23 808 0 808 0 46 22 c81 37 128 139 105 225 -16 60 -51 106 -101 131 l-44 22 -816 0 c-651 -1 -821 -3 -845 -14z" />
                  <path d="M14223 14685 c-170 -37 -307 -162 -372 -339 l-26 -71 0 -2925 0 -2925 22 -70 c56 -178 207 -318 383 -355 41 -8 586 -10 2111 -8 l2056 3 89 44 c144 72 232 176 278 330 15 50 16 273 16 2416 l0 2362 -22 41 c-13 24 -325 345 -735 757 -534 537 -722 720 -755 735 -42 19 -70 20 -1513 19 -1198 0 -1482 -3 -1532 -14z m2757 -915 c0 -497 1 -523 20 -581 12 -33 31 -77 44 -97 58 -91 170 -169 274 -191 35 -7 227 -11 558 -11 l504 0 -2 -2215 -3 -2215 -33 -32 -32 -33 -1983 -3 c-1418 -2 -1993 0 -2020 8 -25 7 -45 22 -57 43 -20 32 -20 75 -20 2895 0 2467 2 2867 14 2891 20 38 41 53 83 60 20 3 625 5 1344 3 l1309 -2 0 -520z m760 -115 l355 -355 -358 0 -357 0 0 355 c0 195 1 355 3 355 1 0 162 -160 357 -355z" />
                  <path d="M14949 12066 c-66 -23 -106 -63 -127 -125 -38 -109 21 -231 126 -261 26 -8 445 -10 1379 -8 l1341 3 43 30 c58 41 84 94 84 172 0 52 -5 68 -31 105 -16 24 -50 54 -74 68 l-45 25 -1330 2 c-1063 2 -1337 0 -1366 -11z" />
                  <path d="M14963 11280 c-179 -42 -208 -290 -44 -377 l44 -23 1340 0 1341 0 43 21 c53 26 88 69 104 132 24 88 -22 187 -107 231 -39 21 -45 21 -1364 23 -729 0 -1340 -2 -1357 -7z" />
                  <path d="M14957 10486 c-163 -46 -198 -264 -59 -361 l44 -30 1352 -3 1352 -2 45 23 c145 77 142 283 -5 359 l-41 21 -1320 4 c-1090 2 -1328 1 -1368 -11z" />
                  <path d="M14925 9684 c-72 -37 -115 -105 -115 -181 0 -55 26 -118 61 -150 60 -55 32 -53 906 -53 764 0 810 1 848 19 152 70 154 285 3 362 -36 18 -71 19 -855 19 -722 0 -822 -2 -848 -16z" />
                  <path d="M4076 7387 c-22 -12 -53 -39 -70 -60 l-31 -39 -3 -740 c-2 -708 -2 -741 17 -782 22 -50 69 -89 126 -105 51 -14 537 -15 586 -1 94 26 149 97 149 193 0 98 -53 171 -145 196 -22 6 -106 11 -188 11 l-147 0 2 473 3 472 176 5 c174 5 176 5 217 34 59 41 85 99 80 181 -3 53 -9 71 -34 102 -17 21 -50 48 -74 61 -43 21 -53 22 -335 22 -282 0 -291 -1 -329 -23z" />
                  <path d="M15755 7398 c-37 -13 -91 -63 -112 -103 -9 -17 -16 -54 -16 -86 0 -74 32 -133 94 -171 44 -28 48 -29 215 -31 l169 -2 3 -472 2 -473 -152 0 c-173 0 -214 -8 -264 -52 -88 -78 -96 -202 -17 -289 57 -63 93 -69 402 -69 258 0 267 1 316 24 58 27 78 47 100 99 13 32 15 131 15 757 0 628 -2 725 -15 758 -20 47 -50 79 -97 103 -34 17 -61 19 -325 18 -172 0 -300 -5 -318 -11z" />
                  <path d="M5109 6728 c-96 -17 -159 -95 -159 -197 0 -85 45 -153 122 -186 34 -13 560 -15 5168 -15 4608 0 5134 2 5168 15 101 43 151 166 109 268 -16 38 -87 104 -119 112 -34 9 -10239 11 -10289 3z" />
                </g>
              </svg>
            </span>
            <div>
              <div className="ocr-decision-title" data-i18n="ocr-dec-opt2-titulo">Procesar un rango de páginas específico</div>
              <div className="ocr-decision-desc" data-i18n="ocr-dec-opt2-desc">Elige exactamente qué páginas digitalizar con vistas previas en miniatura.</div>
            </div>
          </button>

          <button type="button" className="ocr-decision-btn ocr-decision-btn-secondary" onClick={() => void seleccionarOpcionOCR('demanda')}>
            <span className="ocr-decision-icon">
              <svg className="lira-svg-icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </span>
            <div>
              <div className="ocr-decision-title" data-i18n="ocr-dec-opt3-titulo">Procesar página por página sobre la marcha</div>
              <div className="ocr-decision-desc" data-i18n="ocr-dec-opt3-desc">Abre el documento y escanea automáticamente solo la página que estés leyendo.</div>
            </div>
          </button>
        </div>

        <div className="ocr-precision-toggle-row ocr-lang-row">
          <div>
            <div className="ocr-precision-title" data-i18n="ocr-dec-idioma-titulo">Idioma del documento (OCR)</div>
            <div className="ocr-precision-desc" data-i18n="ocr-dec-idioma-desc">Usa el modelo adecuado para conservar espacios y acentos. Los idiomas adicionales se descargan automáticamente la primera vez.</div>
          </div>
          <select id="sel-ocr-idioma-decision" className="ocr-lang-select" data-ocr-idioma-select data-ocr-populated="1" value={estado.idiomaOcr} onChange={(e) => cambiarIdiomaOCR((e.currentTarget as HTMLSelectElement).value)}>
            {IDIOMAS_OCR_CATALOGO.map((item) => <option key={item.id} value={item.id}>{t(item.i18nKey, item.nombre)}</option>)}
          </select>
        </div>

        <label className="ocr-precision-toggle-row" htmlFor="chk-ocr-alta-precision-decision">
          <div>
            <div className="ocr-precision-title" data-i18n="ocr-dec-precision-titulo">OCR Alta Precisión (texto pequeño o denso)</div>
            <div className="ocr-precision-desc" data-i18n="ocr-dec-precision-desc">Tarda unos segundos más por página, pero es más preciso y presenta menos errores.</div>
          </div>
          <input type="checkbox" id="chk-ocr-alta-precision-decision" className="switch-individual" data-ocr-precision-toggle checked={estado.altaPrecision} onChange={(e) => toggleOcrAltaPrecision((e.currentTarget as HTMLInputElement).checked)} />
        </label>

        <div className="ocr-modal-footer">
          <label className="ocr-remember-label">
            <input type="checkbox" id="chk-ocr-recordar-decision" />
            <span data-i18n="ocr-dec-recordar">Recordar preferencia</span>
          </label>
          <button type="button" className="ocr-btn-ghost" onClick={ignorarYEntrarAlPDF}>
            <span data-i18n="ocr-dec-ignorar">Ignorar y entrar al documento</span>
            <svg className="lira-svg-icon" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
