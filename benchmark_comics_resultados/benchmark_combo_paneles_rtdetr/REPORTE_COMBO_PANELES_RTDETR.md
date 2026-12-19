# Benchmark Combo Real: Viñetas (Opción 2 vs Opción 3) + Globos RT-DETR INT8

- **Páginas evaluadas:** 105 páginas reales (6 obras)
- **Tiempo total:** 103.8 s
- **RT-DETR INT8 (globos, compartido):** 443 ms/pág promedio

## Resumen Global

| Combo | Peso Paneles | Latencia Paneles | Latencia Total (Panel+RT-DETR) | Págs con >=2 Viñetas | Viñetas/pág |
|---|---:|---:|---:|---:|---:|
| **A. Manga109 YOLOv11s + RT-DETR INT8** | 36.1 MB | **99 ms** | **541 ms** | 78/105 (74%) | 4.1 |
| **B. RF-DETR Medium + RT-DETR INT8** | 115.0 MB | 330 ms | 773 ms | **89/105 (85%)** | 4.8 |

## Desglose por Obra

| Obra | Págs | Globos RT-DETR/pág | Combo A (>=2p / prom) | Combo B (>=2p / prom) |
|---|---:|---:|---:|---:|
| Invincible (Cómic Color LTR) | 17 | 12.8 | 11/17 (7.6p, 96ms) | 14/17 (8.3p, 328ms) |
| The Amazing Spider-Man (Cómic Color LTR) | 20 | 8.2 | 10/20 (2.9p, 97ms) | 16/20 (4.9p, 332ms) |
| Witch Hat Atelier (Manga B&N RTL) | 12 | 5.2 | 10/12 (4.3p, 100ms) | 10/12 (4.4p, 331ms) |
| Mieruko-chan Cap. 1 (MangaDex RTL) | 16 | 4.9 | 14/16 (3.4p, 101ms) | 15/16 (3.8p, 332ms) |
| Blue Lock Cap. 297 (Manga Español RTL) | 20 | 6.3 | 17/20 (3.4p, 99ms) | 18/20 (3.6p, 327ms) |
| Berserk Vol. 1-41 (Manga B&N RTL) | 20 | 8.1 | 16/20 (3.6p, 99ms) | 16/20 (4.0p, 330ms) |
