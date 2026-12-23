export function renderAnimM5IaMotores(): string {
  return `
    <div class="tour-anim-stage tour-anim-m5-ia">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_ia_problema,cue_ia_rag">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">PDF + Lira AI</span>
            <span class="tour-anim-scene-sub">Trazabilidad 1:1</span>
          </div>
          <div class="tour-anim-m5-rag-row">
            <div class="tour-anim-m5-doc-box" data-cue="cue_ia_problema">
              <div class="tour-anim-m5-doc-title">PDF · Cap. 2 (400 pp.)</div>
              <div class="tour-anim-m5-line"></div>
              <div class="tour-anim-m5-line"></div>
              <div class="tour-anim-m5-line short"></div>
            </div>
            <div class="tour-anim-m5-qa-box" data-cue="cue_ia_rag">
              <div class="tour-anim-m5-chip">Lira AI · Pregunta</div>
              <div class="tour-anim-m5-line"></div>
              <div class="tour-anim-m5-cite-chip">p. 42 · Trazabilidad 1:1</div>
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_ia_ollama,cue_ia_descargar">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">Ollama · Local</span>
            <span class="tour-anim-scene-sub">Offline</span>
          </div>
          <div class="tour-anim-m5-engine-card" data-cue="cue_ia_ollama">
            <div class="tour-anim-m5-engine-title">Ollama (Motor Local Offline)</div>
            <div class="tour-anim-m5-engine-meta">100% en tu PC · Sin internet · Privacidad total</div>
            <div class="tour-anim-m5-install-badge" data-cue="cue_ia_descargar">
              Requiere descargar Ollama + modelo local
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_ia_nube">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">APIs en la Nube</span>
            <span class="tour-anim-scene-sub">API key</span>
          </div>
          <div class="tour-anim-m5-cloud-card" data-cue="cue_ia_nube">
            <div class="tour-anim-m5-chips-wrap">
              <span class="tour-anim-m5-provider">Gemini</span>
              <span class="tour-anim-m5-provider">Groq</span>
              <span class="tour-anim-m5-provider">OpenRouter</span>
              <span class="tour-anim-m5-provider">OpenAI</span>
              <span class="tour-anim-m5-provider">DeepSeek</span>
            </div>
            <div class="tour-anim-m5-engine-meta">Rápido sin cargar tu PC · Requiere API key</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimM5TradMotores(): string {
  return `
    <div class="tour-anim-stage tour-anim-m5-trad">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_trad_google">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">Google Translate</span>
            <span class="tour-anim-scene-sub">En línea</span>
          </div>
          <div class="tour-anim-m5-engine-card" data-cue="cue_trad_google">
            <div class="tour-anim-m5-engine-title">Google Translate (En Línea)</div>
            <div class="tour-anim-m5-engine-meta">+130 idiomas · Rápido · Usa internet</div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_trad_argos,cue_trad_descarga">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">Argos Translate</span>
            <span class="tour-anim-scene-sub">Local offline</span>
          </div>
          <div class="tour-anim-m5-engine-card" data-cue="cue_trad_argos">
            <div class="tour-anim-m5-engine-title">Argos Translate (Motor Local Offline)</div>
            <div class="tour-anim-m5-engine-meta">~46 idiomas · Sin internet · Todo queda en tu PC</div>
            <div class="tour-anim-m5-install-badge" data-cue="cue_trad_descarga">
              Descarga los paquetes de idioma una sola vez
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_trad_modos_motor">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">Configuración</span>
            <span class="tour-anim-scene-sub">3 modos</span>
          </div>
          <div class="tour-anim-m5-modes-list" data-cue="cue_trad_modos_motor">
            <div class="tour-anim-m5-mode-chip active">Híbrido (Google + Argos)</div>
            <div class="tour-anim-m5-mode-chip">Solo Google (en línea)</div>
            <div class="tour-anim-m5-mode-chip">Solo motor local (Argos offline)</div>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function renderAnimM5TradDocumento(): string {
  return `
    <div class="tour-anim-stage tour-anim-m5-doc">
      <div class="tour-anim-scenes">
        <div class="tour-anim-scene scene-active" data-scene-cues="cue_doc_escenario">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">Documento</span>
            <span class="tour-anim-scene-sub">Capa traducida</span>
          </div>
          <div class="tour-anim-m5-rag-row" data-cue="cue_doc_escenario">
            <div class="tour-anim-m5-doc-box">
              <div class="tour-anim-m5-doc-title">Original (EN)</div>
              <div class="tour-anim-m5-line"></div>
              <div class="tour-anim-m5-line short"></div>
            </div>
            <div class="tour-anim-m5-qa-box">
              <div class="tour-anim-m5-cite-chip">Traducción sobre el documento</div>
              <div class="tour-anim-m5-line"></div>
              <div class="tour-anim-m5-line short"></div>
            </div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_doc_alcance">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">Alcance</span>
            <span class="tour-anim-scene-sub">Por páginas</span>
          </div>
          <div class="tour-anim-m5-modes-list" data-cue="cue_doc_alcance">
            <div class="tour-anim-m5-mode-chip active">Página actual</div>
            <div class="tour-anim-m5-mode-chip">Por rango de páginas</div>
            <div class="tour-anim-m5-mode-chip">Todas las páginas</div>
            <div class="tour-anim-m5-install-badge">Forzar retraducción</div>
          </div>
        </div>

        <div class="tour-anim-scene" data-scene-cues="cue_doc_motores">
          <div class="tour-anim-scene-head">
            <span class="tour-anim-badge-pill">Motor elegido</span>
            <span class="tour-anim-scene-sub">Módulo 5 listo</span>
          </div>
          <div class="tour-anim-m5-modes-list" data-cue="cue_doc_motores">
            <div class="tour-anim-m5-mode-chip">Google en línea</div>
            <div class="tour-anim-m5-mode-chip">Argos local con paquetes</div>
            <div class="tour-anim-m5-mode-chip active">Híbrido</div>
          </div>
        </div>
      </div>
    </div>
  `;
}
