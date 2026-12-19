# Benchmark Sweet Spot: Numero de Pasadas OCR por Pagina

Motor fijo: **RT-DETR INT8 + RapidOCR (`latin_PP-OCRv5`, 7.5 MB, CPU 4 hilos)**.

## Resumen Promedio (Curva Tiempo vs Exactitud)

| Estrategia | Promedio OCR | Palabras OK (%) | Caracteres OK (%) | Eficiencia (Palabras% / seg) |
|---|---:|---:|---:|---:|
| 1 pasada (hoja entera) | **2663 ms** | **89.4%** | 93.0% | 33.6 |
| 2 pasadas (2 bandas H) | **3732 ms** | **89.6%** | 93.0% | 24.0 |
| 3 pasadas (3 bandas H) | **6970 ms** | **89.6%** | 93.0% | 12.9 |
| 4 pasadas (cuadrantes 2x2) | **6689 ms** | **81.9%** | 87.3% | 12.2 |
| N pasadas (globo por globo) | **16229 ms** | **83.3%** | 90.2% | 5.1 |

## Invincible p.3 (Cómic Color 640x989) (20 globos)
| Estrategia | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos |
|---|---:|---:|---:|---:|
| 1 pasada (hoja entera) | **4646 ms** | **75.1%** | 80.2% | 18/20 |
| 2 pasadas (2 bandas H) | **5851 ms** | **75.6%** | 80.4% | 18/20 |
| 3 pasadas (3 bandas H) | **10749 ms** | **74.6%** | 80.2% | 18/20 |
| 4 pasadas (cuadrantes 2x2) | **9762 ms** | **71.6%** | 77.3% | 18/20 |
| N pasadas (globo por globo) | **27831 ms** | **69.2%** | 77.7% | 20/20 |

## Witch Hat Atelier p.4 (Manga B&N 2000x2871) (9 globos)
| Estrategia | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos |
|---|---:|---:|---:|---:|
| 1 pasada (hoja entera) | **1951 ms** | **98.4%** | 99.7% | 8/9 |
| 2 pasadas (2 bandas H) | **2733 ms** | **98.4%** | 99.7% | 8/9 |
| 3 pasadas (3 bandas H) | **5004 ms** | **96.7%** | 99.4% | 8/9 |
| 4 pasadas (cuadrantes 2x2) | **5647 ms** | **95.1%** | 99.1% | 8/9 |
| N pasadas (globo por globo) | **11060 ms** | **88.5%** | 95.4% | 9/9 |

## Cómic Español ALL CAPS (900x1200) (4 globos)
| Estrategia | Tiempo OCR | Palabras OK (%) | Caracteres OK (%) | Globos |
|---|---:|---:|---:|---:|
| 1 pasada (hoja entera) | **1392 ms** | **94.7%** | 99.0% | 4/4 |
| 2 pasadas (2 bandas H) | **2612 ms** | **94.7%** | 99.0% | 4/4 |
| 3 pasadas (3 bandas H) | **5158 ms** | **97.4%** | 99.5% | 4/4 |
| 4 pasadas (cuadrantes 2x2) | **4658 ms** | **78.9%** | 85.4% | 4/4 |
| N pasadas (globo por globo) | **9795 ms** | **92.1%** | 97.6% | 4/4 |
