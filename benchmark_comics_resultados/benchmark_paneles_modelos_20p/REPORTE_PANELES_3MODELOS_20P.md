# Benchmark 3 Modelos Neuronales de Vinietas + Globos (105 paginas reales)

Total evaluado: **105 paginas** en CPU ONNX (4 hilos, 110 DPI). Cada imagen muestra **1x3 lado a lado**:
`1. YOLO26n (9.6 MB)` | `2. Manga109 YOLOv11s (36.1 MB)` | `3. RF-DETR Med (115 MB)`.
Leyenda: **Azul (`P1..Pn`)** = viñetas detectadas | **Verde (`#1..#k`)** = globos ordenados por viñeta.

## Resumen Global (Promedio sobre 105 paginas)

| Modelo | Peso | Velocidad (ms/pag) | Vinietas/pag | % Pags con >=2 Vinietas | Globos/pag |
|---|---:|---:|---:|---:|---:|
| 1. YOLO26n Panel (9.6 MB) | 9.6 MB | **82 ms** | 4.4 | **76%** | 3.7 |
| 2. Manga109 YOLOv11s (36.1 MB) | 36.1 MB | **78 ms** | 3.9 | **70%** | 3.0 |
| 3. RF-DETR Med (115 MB) | 115.0 MB | **256 ms** | 4.9 | **85%** | 3.9 |

## Desglose por Obra

### Invincible (Cómic Color LTR) (17 pags — carpeta `invincible/`)
| Modelo | Tiempo (ms) | Vinietas/pag | % Pags >=2 Vinietas | Globos/pag |
|---|---:|---:|---:|---:|
| 1. YOLO26n Panel (9.6 MB) | **100 ms** | 7.6 | 71% | 8.2 |
| 2. Manga109 YOLOv11s (36.1 MB) | **97 ms** | 7.5 | 65% | 4.4 |
| 3. RF-DETR Med (115 MB) | **326 ms** | 8.7 | 82% | 3.1 |

### The Amazing Spider-Man (Cómic Color LTR) (20 pags — carpeta `spiderman/`)
| Modelo | Tiempo (ms) | Vinietas/pag | % Pags >=2 Vinietas | Globos/pag |
|---|---:|---:|---:|---:|
| 1. YOLO26n Panel (9.6 MB) | **96 ms** | 3.6 | 70% | 1.1 |
| 2. Manga109 YOLOv11s (36.1 MB) | **90 ms** | 2.1 | 35% | 0.1 |
| 3. RF-DETR Med (115 MB) | **308 ms** | 4.9 | 80% | 0.6 |

### Witch Hat Atelier (Manga B&N RTL) (12 pags — carpeta `witch_hat/`)
| Modelo | Tiempo (ms) | Vinietas/pag | % Pags >=2 Vinietas | Globos/pag |
|---|---:|---:|---:|---:|
| 1. YOLO26n Panel (9.6 MB) | **72 ms** | 4.8 | 75% | 4.4 |
| 2. Manga109 YOLOv11s (36.1 MB) | **72 ms** | 4.3 | 83% | 4.5 |
| 3. RF-DETR Med (115 MB) | **223 ms** | 4.4 | 83% | 5.2 |

### Mieruko-chan Cap. 1 (MangaDex RTL) (16 pags — carpeta `mieruko/`)
| Modelo | Tiempo (ms) | Vinietas/pag | % Pags >=2 Vinietas | Globos/pag |
|---|---:|---:|---:|---:|
| 1. YOLO26n Panel (9.6 MB) | **77 ms** | 3.2 | 75% | 1.3 |
| 2. Manga109 YOLOv11s (36.1 MB) | **69 ms** | 3.4 | 88% | 1.4 |
| 3. RF-DETR Med (115 MB) | **225 ms** | 3.8 | 94% | 3.3 |

### Blue Lock Cap. 297 (Manga Español RTL) (20 pags — carpeta `blue_lock/`)
| Modelo | Tiempo (ms) | Vinietas/pag | % Pags >=2 Vinietas | Globos/pag |
|---|---:|---:|---:|---:|
| 1. YOLO26n Panel (9.6 MB) | **74 ms** | 3.5 | 85% | 1.9 |
| 2. Manga109 YOLOv11s (36.1 MB) | **70 ms** | 3.0 | 80% | 2.3 |
| 3. RF-DETR Med (115 MB) | **223 ms** | 3.8 | 90% | 4.2 |

### Berserk Vol. 1-41 (Manga B&N RTL) (20 pags — carpeta `berserk/`)
| Modelo | Tiempo (ms) | Vinietas/pag | % Pags >=2 Vinietas | Globos/pag |
|---|---:|---:|---:|---:|
| 1. YOLO26n Panel (9.6 MB) | **71 ms** | 4.2 | 80% | 5.8 |
| 2. Manga109 YOLOv11s (36.1 MB) | **67 ms** | 3.6 | 80% | 5.9 |
| 3. RF-DETR Med (115 MB) | **221 ms** | 4.0 | 80% | 7.2 |
