# LiraLoud
# Copyright 2026 José Pablo González Macías
# Licensed under the Apache License, Version 2.0

"""
==============================================================================
LIRALOUD - MÓDULO RAG OFFLINE & ASISTENTE ACADÉMICO / CIENTÍFICO (FASE 3)
==============================================================================
Gestión vectorial persistente y análisis profundo de literatura científica y PDFs.
Tecnologías:
  - Base de Datos Vectorial: ChromaDB (Local / Persistente en ./lira_db)
  - Motor de Embeddings & LLM: Ollama (gemma4:12b, llama3.1, nomic-embed-text)
  - Chunking Inteligente con Metadatos de Página y Multi-Etapa
  - Soporte de Contexto Completo para Artículos Médicos (hasta 100k caracteres)
  - Concurrencia No Bloqueante: ThreadPoolExecutor + corrutinas async/await (Fase 3)
==============================================================================
"""

import os
import sys
import json
import time
import asyncio
import logging
import ssl
import re
import threading
import urllib.request
import urllib.error
import concurrent.futures
from typing import List, Dict, Any, Optional, Union

try:
    import certifi
    CERTIFI_CAFILE = certifi.where()
except ImportError:
    certifi = None
    CERTIFI_CAFILE = None

try:
    from backend.ia.llm_providers import LLMProviderFactory, BaseLLMProvider, obtener_ssl_context, run_async_safely
except ImportError:
    try:
        from .llm_providers import LLMProviderFactory, BaseLLMProvider, obtener_ssl_context, run_async_safely
    except ImportError:
        from llm_providers import LLMProviderFactory, BaseLLMProvider, obtener_ssl_context, run_async_safely

        def obtener_ssl_context() -> ssl.SSLContext:
            if CERTIFI_CAFILE and os.path.exists(CERTIFI_CAFILE):
                return ssl.create_default_context(cafile=CERTIFI_CAFILE)
            return ssl.create_default_context()

        from backend.core.utils import safe_async_run as run_async_safely

_chromadb_lock = threading.Lock()
_chromadb_cargado = False
chromadb = None
Settings = None


def _obtener_chromadb():
    """Importa chromadb de forma diferida (thread-safe) para no penalizar el arranque."""
    global chromadb, Settings, _chromadb_cargado
    if _chromadb_cargado:
        return chromadb, Settings
    with _chromadb_lock:
        if not _chromadb_cargado:
            try:
                import chromadb as _chromadb
                from chromadb.config import Settings as _Settings
                chromadb = _chromadb
                Settings = _Settings
                _pkg = sys.modules.get("backend.ia.rag_module")
                if _pkg is not None:
                    _pkg.chromadb = _chromadb
            except ImportError:
                chromadb = None
                Settings = None
            _chromadb_cargado = True
    return chromadb, Settings


_ollama_lock = threading.Lock()
_ollama_cargado = False
ollama = None


def _obtener_ollama():
    """Importa ollama de forma diferida (thread-safe) para no penalizar el arranque."""
    global ollama, _ollama_cargado
    if _ollama_cargado:
        return ollama
    with _ollama_lock:
        if not _ollama_cargado:
            try:
                import ollama as _ollama
                ollama = _ollama
                _pkg = sys.modules.get("backend.ia.rag_module")
                if _pkg is not None:
                    _pkg.ollama = _ollama
            except ImportError:
                ollama = None
            _ollama_cargado = True
    return ollama

try:
    from backend.ia.fts_store import LiraFTSStore
except ImportError:
    try:
        from .fts_store import LiraFTSStore
    except ImportError:
        from fts_store import LiraFTSStore

# Configuración de logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("LiraRAG")

# Abreviaturas científicas y médicas comunes que no deben causar corte de oración
ABREVIATURAS_CIENTIFICAS = {
    "dr.", "dra.", "prof.", "et al.", "vs.", "fig.", "figs.", "pág.", "págs.", "pag.", "pags.",
    "vol.", "vols.", "no.", "nos.", "e.g.", "i.e.", "p.ej.", "aprox.", "min.", "max.",
    "obs.", "ref.", "refs.", "art.", "arts.", "tab.", "tabs.", "cap.", "caps.", "ed.", "eds."
}

# =============================================================================
# PLANTILLAS DE SUB-PREGUNTAS ESTÁTICAS PARA TAREAS FRECUENTES (FASE 0 - VÍA 1)
# =============================================================================
PLANTILLAS_SUBPREGUNTAS: Dict[str, Dict[str, Any]] = {
    "resumen": {
        "nombre": "Resumen Estructurado",
        "subpreguntas": [
            {
                "titulo": "Identificación y Tema Principal",
                "pregunta": "¿Cuál es el título o asunto del documento, quién es su autor (si figura) y de qué trata en esencia?"
            },
            {
                "titulo": "Ideas Clave y Estructura del Contenido",
                "pregunta": "¿Cuáles son las ideas principales, puntos importantes o ejes temáticos que desarrolla el documento?"
            },
            {
                "titulo": "Detalles Relevantes y Ejemplos",
                "pregunta": "¿Qué datos, explicaciones, casos o ejemplos concretos destacan dentro del texto?"
            },
            {
                "titulo": "Cierre, Conclusiones o Aplicaciones",
                "pregunta": "¿Qué conclusiones, aprendizajes clave o aplicaciones prácticas deja el documento?"
            }
        ]
    },
    "resumen_narrativo": {
        "nombre": "Resumen Narrativo",
        "subpreguntas": [
            {
                "titulo": "Título, Autor y Premisa",
                "pregunta": "¿Cuál es el título de la obra, su autor (si consta) y la premisa o situación inicial de la historia?"
            },
            {
                "titulo": "Personajes y Escenario",
                "pregunta": "¿Quiénes son los personajes principales, qué roles cumplen y en qué lugar o época se desarrolla la historia?"
            },
            {
                "titulo": "Trama y Eventos Principales",
                "pregunta": "¿Cuáles son los acontecimientos, conflictos y giros más importantes que ocurren a lo largo del relato?"
            },
            {
                "titulo": "Desenlace y Temas Centrales",
                "pregunta": "¿Cómo se resuelve la historia (hasta donde abarca el texto) y qué temas o mensajes centrales transmite?"
            }
        ]
    },
    "resumen_tecnico": {
        "nombre": "Resumen Técnico y Guía",
        "subpreguntas": [
            {
                "titulo": "Propósito y Alcance del Documento",
                "pregunta": "¿Qué sistema, herramienta, proceso o tema técnico describe este documento y para qué sirve?"
            },
            {
                "titulo": "Conceptos, Requisitos y Componentes",
                "pregunta": "¿Cuáles son los componentes, conceptos técnicos, requisitos o parámetros principales descritos?"
            },
            {
                "titulo": "Procedimientos, Pasos o Funcionamiento",
                "pregunta": "¿Qué pasos, comandos, reglas de operación o mecanismos de funcionamiento se explican?"
            },
            {
                "titulo": "Recomendaciones, Límites y Cierre",
                "pregunta": "¿Qué advertencias, buenas prácticas, limitaciones o conclusiones técnicas destaca el documento?"
            }
        ]
    },
    "academico": {
        "nombre": "Síntesis Médica y Científica",
        "subpreguntas": [
            {
                "titulo": "Contexto Clínico y Objetivos",
                "pregunta": "Identifica el título original del artículo, autores, contexto clínico, objetivo primario y outcomes evaluados."
            },
            {
                "titulo": "Metodología, Población y Diseño",
                "pregunta": "Detalla el diseño del estudio (ensayo clínico, cohorte, etc.), criterios de selección, número de participantes (N) y análisis estadístico."
            },
            {
                "titulo": "Resultados Numéricos y Estadísticos",
                "pregunta": "Extrae valores numéricos exactos, p-values, intervalos de confianza (IC 95%), HR, RR, OR, NNT o heterogeneidad (I²)."
            },
            {
                "titulo": "Discusión, Limitaciones y Conclusiones",
                "pregunta": "Sintetiza la interpretación clínica del efecto, reducción de riesgo, limitaciones metodológicas y conclusión final."
            }
        ]
    },
    "conclusiones": {
        "nombre": "Extracción de Conclusiones y Hallazgos",
        "subpreguntas": [
            {
                "titulo": "Hallazgos y Resultados Principales",
                "pregunta": "¿Cuáles son los principales hallazgos, tesis demostradas o descubrimientos expuestos en el texto?"
            },
            {
                "titulo": "Conclusiones Finales e Implicaciones",
                "pregunta": "¿Cuáles son las conclusiones directas expresadas por los autores, sus implicaciones prácticas y recomendaciones futuras?"
            }
        ]
    },
    "conceptos": {
        "nombre": "Glosario y Conceptos Clave",
        "subpreguntas": [
            {
                "titulo": "Conceptos y Términos Clave",
                "pregunta": "Extrae y define con precisión los conceptos fundamentales, términos teóricos y categorías centrales explicadas en la obra."
            },
            {
                "titulo": "Abreviaturas y Terminología Especializada",
                "pregunta": "Lista los términos especializados, abreviaturas y distinciones conceptuales relevantes introducidas en el documento."
            }
        ]
    },
    "analisis_critico": {
        "nombre": "Análisis Crítico y Argumentativo",
        "subpreguntas": [
            {
                "titulo": "Fortalezas Argumentativas y Teóricas",
                "pregunta": "¿Cuáles son las mayores fortalezas, originalidad o aciertos argumentativos y metodológicos del texto?"
            },
            {
                "titulo": "Limitaciones, Tensiones o Posibles Sesgos",
                "pregunta": "¿Qué limitaciones, contradicciones, tensiones conceptuales o aspectos no resueltos se identifican en el trabajo?"
            }
        ]
    }
}


def detectar_tipo_documento(texto_muestra: str) -> str:
    """
    Clasifica de forma ligera el tipo de documento a partir de una muestra textual
    para adaptar la estructura de resumen ('academico', 'narrativo', 'tecnico' o 'general').
    """
    muestra = str(texto_muestra or "")[:12000]
    if not muestra.strip():
        return "general"

    lower = muestra.lower()

    # Señales académicas / científicas / médicas
    senales_acad = (
        r"\babstract\b", r"\bmetodolog[ií]a\b", r"\bmethodology\b", r"\bhip[oó]tesis\b",
        r"\bhypothesis\b", r"\bp\s*[<=>]\s*0\.\d+", r"\bic\s*95%", r"\b95%\s*ci\b",
        r"\bdoi:\s*", r"\breferencias\b", r"\bbibliograf[ií]a\b", r"\bet\s+al\.",
        r"\bensayo\s+cl[ií]nico\b", r"\bclinical\s+trial\b", r"\bcohorte\b", r"\bcohort\b",
        r"\bresultados\b", r"\bresults\b", r"\bdiscusi[oó]n\b", r"\bdiscussion\b",
    )
    score_acad = sum(1 for pat in senales_acad if re.search(pat, lower))

    # Señales narrativas / ficción / guion
    senales_narr = (
        r"(?m)^\s*[—–-]\s*[A-ZÁÉÍÓÚÑ¡¿]",
        r"\bcap[ií]tulo\s+\d+\b", r"\bchapter\s+\d+\b",
        r"\bprotagonista\b", r"\bnarrador\s*:", r"\bpersonajes?\b",
        r"\bhab[ií]a\s+una\s+vez\b", r"\bonce\s+upon\s+a\s+time\b",
        r"\bsusurr[oó]\b", r"\bexclam[oó]\b", r"\brespondi[oó]\b", r"\bpregunt[oó]\b",
        r"\bwhispered\b", r"\bexclaimed\b", r"\banswered\b",
    )
    score_narr = sum(1 for pat in senales_narr if re.search(pat, muestra if pat.startswith("(?m)") else lower))

    # Señales técnicas / manual / guía práctica
    senales_tec = (
        r"\binstalaci[oó]n\b", r"\binstallation\b", r"\bconfiguraci[oó]n\b", r"\bconfiguration\b",
        r"\brequisitos\b", r"\brequirements\b", r"\bcomando\b", r"\bcommand\b",
        r"\bpaso\s+\d+\b", r"\bstep\s+\d+\b", r"\bpar[aá]metros?\b", r"\bparameters?\b",
        r"\bapi\b", r"\bcli\b", r"\bjson\b", r"\bendpoint\b", r"\bmanual\b", r"\btutorial\b",
        r"\bgu[ií]a\s+(de|pr[aá]ctica|r[aá]pida)\b", r"\btroubleshooting\b",
    )
    score_tec = sum(1 for pat in senales_tec if re.search(pat, lower))

    scores = {
        "academico": score_acad,
        "narrativo": score_narr,
        "tecnico": score_tec,
    }
    mejor_tipo, mejor_score = max(scores.items(), key=lambda kv: kv[1])
    if mejor_score >= 2:
        return mejor_tipo
    return "general"



