"""
Módulo independiente de localización de idioma para LiraAI / RAG.

Asegura que las respuestas del LLM y los títulos de secciones de las plantillas
(Resumen, Conclusiones Clave, Glosario, Flashcards, Síntesis Académica, etc.)
se generen en el idioma activo de la interfaz de LiraLoud.
"""
from typing import Any, Dict, Optional

MAPA_IDIOMAS_UI: Dict[str, str] = {
    "es": "Spanish (Español)",
    "en": "English",
    "fr": "French (Français)",
    "de": "German (Deutsch)",
    "pt": "Portuguese (Português)",
    "ar": "Arabic (العربية)",
    "bn": "Bengali (বাংলা)",
    "hi": "Hindi (हिन्दी)",
    "ru": "Russian (Русский)",
    "zh": "Chinese (中文)",
}

_MARCADOR_DIRECTIVA = "[LIRALOUD_UI_LANGUAGE_RULE]"

TITULOS_SECCIONES_I18N: Dict[str, Dict[str, str]] = {
    "en": {
        "Identificación y Tema Principal": "Overview & Main Topic",
        "Ideas Clave y Estructura del Contenido": "Key Ideas & Content Structure",
        "Detalles Relevantes y Ejemplos": "Relevant Details & Examples",
        "Cierre, Conclusiones o Aplicaciones": "Takeaways, Conclusions & Applications",
        "Título, Autor y Premisa": "Title, Author & Premise",
        "Personajes y Escenario": "Characters & Setting",
        "Trama y Eventos Principales": "Plot & Key Events",
        "Desenlace y Temas Centrales": "Resolution & Central Themes",
        "Propósito y Alcance del Documento": "Document Purpose & Scope",
        "Conceptos, Requisitos y Componentes": "Concepts, Requirements & Components",
        "Procedimientos, Pasos o Funcionamiento": "Procedures, Steps & Operation",
        "Recomendaciones, Límites y Cierre": "Recommendations, Limits & Wrap-up",
        "Título, Autor y Tema Central": "Title, Author & Core Topic",
        "Tesis y Planteamiento Principal": "Thesis & Main Premise",
        "Argumentos Clave y Desarrollo Temático": "Key Arguments & Thematic Development",
        "Conclusiones y Reflexiones Finales": "Conclusions & Final Reflections",
        "Contexto Clínico y Objetivos": "Clinical Context & Objectives",
        "Metodología, Población y Diseño": "Methodology, Population & Design",
        "Resultados Numéricos y Estadísticos": "Numerical & Statistical Results",
        "Discusión, Limitaciones y Conclusiones": "Discussion, Limitations & Conclusions",
        "Hallazgos y Resultados Principales": "Main Findings & Results",
        "Conclusiones Finales e Implicaciones": "Final Conclusions & Implications",
        "Conceptos y Términos Clave": "Key Concepts & Terms",
        "Abreviaturas y Terminología Especializada": "Abbreviations & Specialized Terminology",
        "Fortalezas Argumentativas y Teóricas": "Argumentative & Theoretical Strengths",
        "Limitaciones, Tensiones o Posibles Sesgos": "Limitations, Tensions & Potential Biases",
    },
    "fr": {
        "Identificación y Tema Principal": "Présentation et Thème Principal",
        "Ideas Clave y Estructura del Contenido": "Idées Clés et Structure du Contenu",
        "Detalles Relevantes y Ejemplos": "Détails Pertinents et Exemples",
        "Cierre, Conclusiones o Aplicaciones": "Conclusions et Applications Pratiques",
        "Título, Autor y Premisa": "Titre, Auteur et Prémisse",
        "Personajes y Escenario": "Personnages et Cadre",
        "Trama y Eventos Principales": "Intrigue et Événements Clés",
        "Desenlace y Temas Centrales": "Dénouement et Thèmes Centraux",
        "Propósito y Alcance del Documento": "Objectif et Portée du Document",
        "Conceptos, Requisitos y Componentes": "Concepts, Prérequis et Composants",
        "Procedimientos, Pasos o Funcionamiento": "Procédures, Étapes et Fonctionnement",
        "Recomendaciones, Límites y Cierre": "Recommandations, Limites et Conclusion",
        "Título, Autor y Tema Central": "Titre, Auteur et Thème Central",
        "Tesis y Planteamiento Principal": "Thèse et Problématique Principale",
        "Argumentos Clave y Desarrollo Temático": "Arguments Clés et Développement Thématique",
        "Conclusiones y Reflexiones Finales": "Conclusions et Réflexions Finales",
        "Contexto Clínico y Objetivos": "Contexte Clinique et Objectifs",
        "Metodología, Población y Diseño": "Méthodologie, Population et Conception",
        "Resultados Numéricos y Estadísticos": "Résultats Numériques et Statistiques",
        "Discusión, Limitaciones y Conclusiones": "Discussion, Limites et Conclusions",
        "Hallazgos y Resultados Principales": "Principaux Résultats et Constats",
        "Conclusiones Finales e Implicaciones": "Conclusions Finales et Implications",
        "Conceptos y Términos Clave": "Concepts et Termes Clés",
        "Abreviaturas y Terminología Especializada": "Abréviations et Terminologie Spécialisée",
        "Fortalezas Argumentativas y Teóricas": "Forces Argumentatives et Théoriques",
        "Limitaciones, Tensiones o Posibles Sesgos": "Limites, Tensions et Biais Potentiels",
    },
    "de": {
        "Identificación y Tema Principal": "Überblick und Hauptthema",
        "Ideas Clave y Estructura del Contenido": "Kernaussagen und Inhaltsstruktur",
        "Detalles Relevantes y Ejemplos": "Wichtige Details und Beispiele",
        "Cierre, Conclusiones o Aplicaciones": "Fazit und praktische Anwendungen",
        "Título, Autor y Premisa": "Titel, Autor und Prämisse",
        "Personajes y Escenario": "Figuren und Schauplatz",
        "Trama y Eventos Principales": "Handlung und zentrale Ereignisse",
        "Desenlace y Temas Centrales": "Auflösung und zentrale Themen",
        "Propósito y Alcance del Documento": "Zweck und Umfang des Dokuments",
        "Conceptos, Requisitos y Componentes": "Konzepte, Anforderungen und Komponenten",
        "Procedimientos, Pasos o Funcionamiento": "Verfahren, Schritte und Funktionsweise",
        "Recomendaciones, Límites y Cierre": "Empfehlungen, Grenzen und Abschluss",
        "Título, Autor y Tema Central": "Titel, Autor und Kernthema",
        "Tesis y Planteamiento Principal": "These und Hauptansatz",
        "Argumentos Clave y Desarrollo Temático": "Schlüsselargumente und thematische Entwicklung",
        "Conclusiones y Reflexiones Finales": "Schlussfolgerungen und abschließende Gedanken",
        "Contexto Clínico y Objetivos": "Klinischer Kontext und Ziele",
        "Metodología, Población y Diseño": "Methodik, Population und Design",
        "Resultados Numéricos y Estadísticos": "Numerische und statistische Ergebnisse",
        "Discusión, Limitaciones y Conclusiones": "Diskussion, Limitationen und Fazit",
        "Hallazgos y Resultados Principales": "Wichtigste Erkenntnisse und Ergebnisse",
        "Conclusiones Finales e Implicaciones": "Abschließende Schlussfolgerungen und Implikationen",
        "Conceptos y Términos Clave": "Schlüsselkonzepte und Begriffe",
        "Abreviaturas y Terminología Especializada": "Abkürzungen und Fachterminologie",
        "Fortalezas Argumentativas y Teóricas": "Argumentative und theoretische Stärken",
        "Limitaciones, Tensiones o Posibles Sesgos": "Einschränkungen, Spannungen und mögliche Verzerrungen",
    },
    "pt": {
        "Identificación y Tema Principal": "Identificação e Tema Principal",
        "Ideas Clave y Estructura del Contenido": "Ideias-Chave e Estrutura do Conteúdo",
        "Detalles Relevantes y Ejemplos": "Detalhes Relevantes e Exemplos",
        "Cierre, Conclusiones o Aplicaciones": "Conclusões e Aplicações Práticas",
        "Título, Autor y Premisa": "Título, Autor e Premissa",
        "Personajes y Escenario": "Personagens e Cenário",
        "Trama y Eventos Principales": "Enredo e Eventos Principais",
        "Desenlace y Temas Centrales": "Desfecho e Temas Centrais",
        "Propósito y Alcance del Documento": "Propósito e Escopo do Documento",
        "Conceptos, Requisitos y Componentes": "Conceitos, Requisitos e Componentes",
        "Procedimientos, Pasos o Funcionamiento": "Procedimentos, Etapas e Funcionamento",
        "Recomendaciones, Límites y Cierre": "Recomendações, Limites e Encerramento",
        "Título, Autor y Tema Central": "Título, Autor e Tema Central",
        "Tesis y Planteamiento Principal": "Tese e Abordagem Principal",
        "Argumentos Clave y Desarrollo Temático": "Argumentos-Chave e Desenvolvimento Temático",
        "Conclusiones y Reflexiones Finales": "Conclusões e Reflexões Finais",
        "Contexto Clínico y Objetivos": "Contexto Clínico e Objetivos",
        "Metodología, Población y Diseño": "Metodologia, População e Desenho",
        "Resultados Numéricos y Estadísticos": "Resultados Numéricos e Estatísticos",
        "Discusión, Limitaciones y Conclusiones": "Discussão, Limitações e Conclusões",
        "Hallazgos y Resultados Principales": "Principais Achados e Resultados",
        "Conclusiones Finales e Implicaciones": "Conclusões Finais e Implicações",
        "Conceptos y Términos Clave": "Conceitos e Termos-Chave",
        "Abreviaturas y Terminología Especializada": "Abreviações e Terminologia Especializada",
        "Fortalezas Argumentativas y Teóricas": "Pontos Fortes Argumentativos e Teóricos",
        "Limitaciones, Tensiones o Posibles Sesgos": "Limitações, Tensões ou Possíveis Vieses",
    },
    "ar": {
        "Identificación y Tema Principal": "نظرة عامة والموضوع الرئيسي",
        "Ideas Clave y Estructura del Contenido": "الأفكار الرئيسية وبنية المحتوى",
        "Detalles Relevantes y Ejemplos": "التفاصيل المهمة والأمثلة",
        "Cierre, Conclusiones o Aplicaciones": "الخلاصة والاستنتاجات والتطبيقات",
        "Título, Autor y Premisa": "العنوان والمؤلف والفكرة الأساسية",
        "Personajes y Escenario": "الشخصيات والإطار المكاني والزماني",
        "Trama y Eventos Principales": "الحبكة والأحداث الرئيسية",
        "Desenlace y Temas Centrales": "النهاية والموضوعات المحورية",
        "Propósito y Alcance del Documento": "الغرض من المستند ونطاقه",
        "Conceptos, Requisitos y Componentes": "المفاهيم والمتطلبات والمكونات",
        "Procedimientos, Pasos o Funcionamiento": "الإجراءات والخطوات وآلية العمل",
        "Recomendaciones, Límites y Cierre": "التوصيات والقيود والخاتمة",
        "Título, Autor y Tema Central": "العنوان والمؤلف والموضوع الرئيسي",
        "Tesis y Planteamiento Principal": "الأطروحة والطرح الرئيسي",
        "Argumentos Clave y Desarrollo Temático": "الحجج الرئيسية والتطور الموضوعي",
        "Conclusiones y Reflexiones Finales": "الاستنتاجات والتأملات الختامية",
        "Contexto Clínico y Objetivos": "السياق السريري والأهداف",
        "Metodología, Población y Diseño": "المنهجية والعينة والتصميم",
        "Resultados Numéricos y Estadísticos": "النتائج الرقمية والإحصائية",
        "Discusión, Limitaciones y Conclusiones": "المناقشة والقيود والاستنتاجات",
        "Hallazgos y Resultados Principales": "النتائج والاكتشافات الرئيسية",
        "Conclusiones Finales e Implicaciones": "الاستنتاجات النهائية والتداعيات",
        "Conceptos y Términos Clave": "المفاهيم والمصطلحات الأساسية",
        "Abreviaturas y Terminología Especializada": "الاختصارات والمصطلحات المتخصصة",
        "Fortalezas Argumentativas y Teóricas": "نقاط القوة الحجاجية والنظرية",
        "Limitaciones, Tensiones o Posibles Sesgos": "القيود والتوترات والتحيزات المحتملة",
    },
    "bn": {
        "Identificación y Tema Principal": "পরিচিতি ও মূল বিষয়",
        "Ideas Clave y Estructura del Contenido": "মূল ধারণা ও বিষয়বস্তুর কাঠামো",
        "Detalles Relevantes y Ejemplos": "গুরুত্বপূর্ণ বিবরণ ও উদাহরণ",
        "Cierre, Conclusiones o Aplicaciones": "উপসংহার ও ব্যবহারিক প্রয়োগ",
        "Título, Autor y Premisa": "শিরোনাম, লেখক ও সূচনা",
        "Personajes y Escenario": "চরিত্র ও পটভূমি",
        "Trama y Eventos Principales": "কাহিনি ও প্রধান ঘটনাবলি",
        "Desenlace y Temas Centrales": "সমাপ্তি ও মূল ভাবনা",
        "Propósito y Alcance del Documento": "নথির উদ্দেশ্য ও পরিধি",
        "Conceptos, Requisitos y Componentes": "ধারণা, প্রয়োজনীয়তা ও উপাদান",
        "Procedimientos, Pasos o Funcionamiento": "ধাপ, প্রক্রিয়া ও কার্যপদ্ধতি",
        "Recomendaciones, Límites y Cierre": "পরামর্শ, সীমাবদ্ধতা ও সমাপ্তি",
        "Título, Autor y Tema Central": "শিরোনাম, লেখক ও মূল বিষয়",
        "Tesis y Planteamiento Principal": "মূল থিসিস ও প্রস্তাবনা",
        "Argumentos Clave y Desarrollo Temático": "মূল যুক্তি ও বিষয়ভিত্তিক বিকাশ",
        "Conclusiones y Reflexiones Finales": "উপসংহার ও চূড়ান্ত ভাবনা",
        "Contexto Clínico y Objetivos": "ক্লিনিক্যাল প্রেক্ষাপট ও উদ্দেশ্য",
        "Metodología, Población y Diseño": "পদ্ধতি, জনসংখ্যা ও নকশা",
        "Resultados Numéricos y Estadísticos": "সংখ্যাগত ও পরিসংখ্যানগত ফলাফল",
        "Discusión, Limitaciones y Conclusiones": "আলোচনা, সীমাবদ্ধতা ও উপসংহার",
        "Hallazgos y Resultados Principales": "প্রধান ফলাফল ও অনুসন্ধান",
        "Conclusiones Finales e Implicaciones": "চূড়ান্ত উপসংহার ও প্রভাব",
        "Conceptos y Términos Clave": "মূল ধারণা ও পরিভাষা",
        "Abreviaturas y Terminología Especializada": "সংক্ষিপ্ত রূপ ও বিশেষায়িত পরিভাষা",
        "Fortalezas Argumentativas y Teóricas": "যুক্তিগত ও তাত্ত্বিক শক্তি",
        "Limitaciones, Tensiones o Posibles Sesgos": "সীমাবদ্ধতা, টানাপোড়েন ও সম্ভাব্য পক্ষপাত",
    },
    "hi": {
        "Identificación y Tema Principal": "परिचय और मुख्य विषय",
        "Ideas Clave y Estructura del Contenido": "प्रमुख विचार और सामग्री की संरचना",
        "Detalles Relevantes y Ejemplos": "महत्वपूर्ण विवरण और उदाहरण",
        "Cierre, Conclusiones o Aplicaciones": "निष्कर्ष और व्यावहारिक उपयोग",
        "Título, Autor y Premisa": "शीर्षक, लेखक और आधार",
        "Personajes y Escenario": "पात्र और पृष्ठभूमि",
        "Trama y Eventos Principales": "कथानक और प्रमुख घटनाएँ",
        "Desenlace y Temas Centrales": "समापन और केंद्रीय विषय",
        "Propósito y Alcance del Documento": "दस्तावेज़ का उद्देश्य और दायरा",
        "Conceptos, Requisitos y Componentes": "अवधारणाएँ, आवश्यकताएँ और घटक",
        "Procedimientos, Pasos o Funcionamiento": "प्रक्रिया, चरण और कार्यप्रणाली",
        "Recomendaciones, Límites y Cierre": "सुझाव, सीमाएँ और समापन",
        "Título, Autor y Tema Central": "शीर्षक, लेखक और मुख्य विषय",
        "Tesis y Planteamiento Principal": "मुख्य थीसिस और दृष्टिकोण",
        "Argumentos Clave y Desarrollo Temático": "मुख्य तर्क और विषयगत विकास",
        "Conclusiones y Reflexiones Finales": "निष्कर्ष और अंतिम विचार",
        "Contexto Clínico y Objetivos": "नैदानिक संदर्भ और उद्देश्य",
        "Metodología, Población y Diseño": "पद्धति, जनसंख्या और डिज़ाइन",
        "Resultados Numéricos y Estadísticos": "संख्यात्मक और सांख्यिकीय परिणाम",
        "Discusión, Limitaciones y Conclusiones": "चर्चा, सीमाएँ और निष्कर्ष",
        "Hallazgos y Resultados Principales": "प्रमुख निष्कर्ष और परिणाम",
        "Conclusiones Finales e Implicaciones": "अंतिम निष्कर्ष और निहितार्थ",
        "Conceptos y Términos Clave": "प्रमुख अवधारणाएँ और शब्दावली",
        "Abreviaturas y Terminología Especializada": "संक्षिप्ताक्षर और विशिष्ट शब्दावली",
        "Fortalezas Argumentativas y Teóricas": "तार्किक और सैद्धांतिक खूबियाँ",
        "Limitaciones, Tensiones o Posibles Sesgos": "सीमाएँ, तनाव या संभावित पूर्वाग्रह",
    },
    "ru": {
        "Identificación y Tema Principal": "Обзор и основная тема",
        "Ideas Clave y Estructura del Contenido": "Ключевые идеи и структура содержания",
        "Detalles Relevantes y Ejemplos": "Важные детали и примеры",
        "Cierre, Conclusiones o Aplicaciones": "Итоги, выводы и применение",
        "Título, Autor y Premisa": "Название, автор и завязка",
        "Personajes y Escenario": "Персонажи и место действия",
        "Trama y Eventos Principales": "Сюжет и ключевые события",
        "Desenlace y Temas Centrales": "Развязка и центральные темы",
        "Propósito y Alcance del Documento": "Назначение и область документа",
        "Conceptos, Requisitos y Componentes": "Понятия, требования и компоненты",
        "Procedimientos, Pasos o Funcionamiento": "Процедуры, шаги и принцип работы",
        "Recomendaciones, Límites y Cierre": "Рекомендации, ограничения и итог",
        "Título, Autor y Tema Central": "Название, автор и основная тема",
        "Tesis y Planteamiento Principal": "Основной тезис и постановка вопроса",
        "Argumentos Clave y Desarrollo Temático": "Ключевые аргументы и развитие темы",
        "Conclusiones y Reflexiones Finales": "Выводы и итоговые размышления",
        "Contexto Clínico y Objetivos": "Клинический контекст и цели",
        "Metodología, Población y Diseño": "Методология, выборка и дизайн",
        "Resultados Numéricos y Estadísticos": "Числовые и статистические результаты",
        "Discusión, Limitaciones y Conclusiones": "Обсуждение, ограничения и выводы",
        "Hallazgos y Resultados Principales": "Основные выводы и результаты",
        "Conclusiones Finales e Implicaciones": "Итоговые заключения и практическое значение",
        "Conceptos y Términos Clave": "Ключевые понятия и термины",
        "Abreviaturas y Terminología Especializada": "Сокращения и специальная терминология",
        "Fortalezas Argumentativas y Teóricas": "Аргументативные и теоретические сильные стороны",
        "Limitaciones, Tensiones o Posibles Sesgos": "Ограничения, противоречия и возможные искажения",
    },
    "zh": {
        "Identificación y Tema Principal": "概述与核心主题",
        "Ideas Clave y Estructura del Contenido": "核心要点与内容结构",
        "Detalles Relevantes y Ejemplos": "关键细节与示例",
        "Cierre, Conclusiones o Aplicaciones": "总结、结论与实际应用",
        "Título, Autor y Premisa": "标题、作者与故事背景",
        "Personajes y Escenario": "主要人物与场景",
        "Trama y Eventos Principales": "情节与关键事件",
        "Desenlace y Temas Centrales": "结局与核心主题",
        "Propósito y Alcance del Documento": "文档目的与适用范围",
        "Conceptos, Requisitos y Componentes": "核心概念、要求与组件",
        "Procedimientos, Pasos o Funcionamiento": "操作步骤与工作原理",
        "Recomendaciones, Límites y Cierre": "建议、限制与总结",
        "Título, Autor y Tema Central": "标题、作者与核心主题",
        "Tesis y Planteamiento Principal": "核心论点与主要立场",
        "Argumentos Clave y Desarrollo Temático": "关键论据与主题展开",
        "Conclusiones y Reflexiones Finales": "结论与最终思考",
        "Contexto Clínico y Objetivos": "临床背景与目标",
        "Metodología, Población y Diseño": "方法论、研究对象与设计",
        "Resultados Numéricos y Estadísticos": "数值与统计结果",
        "Discusión, Limitaciones y Conclusiones": "讨论、局限性与结论",
        "Hallazgos y Resultados Principales": "主要发现与结果",
        "Conclusiones Finales e Implicaciones": "最终结论与启示",
        "Conceptos y Términos Clave": "核心概念与术语",
        "Abreviaturas y Terminología Especializada": "缩写与专业术语",
        "Fortalezas Argumentativas y Teóricas": "论证与理论优势",
        "Limitaciones, Tensiones o Posibles Sesgos": "局限性、张力与潜在偏见",
    },
}


def normalizar_codigo_idioma_ui(codigo: Optional[str]) -> str:
    """Normaliza un código de idioma UI ('en-US' -> 'en'); por defecto 'es'."""
    if not codigo:
        return "es"
    base = str(codigo).strip().lower().split("-")[0].split("_")[0]
    return base if base in MAPA_IDIOMAS_UI else "es"


def obtener_idioma_ui_activo(idioma_override: Optional[str] = None) -> str:
    """Resuelve el idioma UI activo priorizando `idioma_override` y luego `ajustes_lectura.json`."""
    if idioma_override:
        return normalizar_codigo_idioma_ui(idioma_override)
    try:
        from backend.core.gestor_archivos import cargar_ajustes_lectura
        ajustes = cargar_ajustes_lectura() or {}
        if ajustes.get("idioma_ui"):
            return normalizar_codigo_idioma_ui(ajustes.get("idioma_ui"))
    except Exception:
        pass
    return "es"


def construir_directiva_idioma_llm(idioma_ui: Optional[str]) -> str:
    """Construye una directiva explícita para que el LLM responda en el idioma UI elegido."""
    cod = normalizar_codigo_idioma_ui(idioma_ui)
    nombre = MAPA_IDIOMAS_UI[cod]
    return (
        f"\n\n{_MARCADOR_DIRECTIVA}\n"
        f"CRITICAL LANGUAGE REQUIREMENT: You MUST write your ENTIRE response in {nombre} "
        f"(including all headings, bullet points, labels, and explanations), regardless of "
        f"the language used in the prompt template or the source document excerpts."
    )


def inyectar_directiva_idioma_en_system_prompt(
    system_prompt: str,
    idioma_ui: Optional[str] = None,
) -> str:
    """Agrega de forma idempotente la directiva de idioma activo al system_prompt."""
    base = str(system_prompt or "")
    if _MARCADOR_DIRECTIVA in base:
        return base
    cod = obtener_idioma_ui_activo(idioma_ui)
    return base + construir_directiva_idioma_llm(cod)


def traducir_titulo_seccion_plantilla(titulo_es: str, idioma_ui: Optional[str] = None) -> str:
    """Traduce un título de sección de plantilla al idioma UI activo sin mutar el original."""
    cod = obtener_idioma_ui_activo(idioma_ui)
    mapa = TITULOS_SECCIONES_I18N.get(cod)
    if not mapa:
        return titulo_es
    return mapa.get(titulo_es, titulo_es)


def localizar_plantilla_subpreguntas(
    plantilla: Optional[Dict[str, Any]],
    idioma_ui: Optional[str] = None,
) -> Optional[Dict[str, Any]]:
    """Devuelve una copia superficial de la plantilla con títulos de sección localizados."""
    if not isinstance(plantilla, dict):
        return plantilla
    cod = obtener_idioma_ui_activo(idioma_ui)
    if cod == "es":
        return plantilla
    subs = plantilla.get("subpreguntas") or []
    return {
        **plantilla,
        "subpreguntas": [
            {**s, "titulo": traducir_titulo_seccion_plantilla(s.get("titulo", ""), cod)}
            for s in subs
        ],
    }
