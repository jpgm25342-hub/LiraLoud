# Benchmark 20 Paginas por Obra: Doble Vision (Vinietas XY-Cut + Globos RT-DETR INT8)

Total evaluado: **105 paginas reales** across **6 obras** (CPU ONNX, 110 DPI).
Leyenda de las imagenes: **Azul (`P1..Pn`)** = viñetas XY-Cut | **Verde (`#1..#k`)** = globos RT-DETR en orden final.

| Obra | Dir | Pags | XY-Cut (ms) | RT-DETR (ms) | Total Det (ms) | Vinietas/pag | % Pags con Vinietas | Globos/pag | Carpeta |
|---|---|---:|---:|---:|---:|---:|---:|---:|---|
| Invincible (Cómic Color LTR) | LTR | 17 | 9.1 ms | 681 ms | **691 ms** | 12.0 | 82% | 12.7 | `invincible/` |
| The Amazing Spider-Man (Cómic Color LTR) | LTR | 20 | 3.2 ms | 555 ms | **558 ms** | 11.3 | 90% | 7.8 | `spiderman/` |
| Witch Hat Atelier (Manga B&N RTL) | RTL | 12 | 30.7 ms | 576 ms | **606 ms** | 14.1 | 92% | 5.2 | `witch_hat/` |
| Mieruko-chan Cap. 1 (MangaDex RTL) | RTL | 16 | 19.1 ms | 484 ms | **503 ms** | 9.9 | 94% | 5.1 | `mieruko/` |
| Blue Lock Cap. 297 (Manga Español RTL) | RTL | 20 | 2.2 ms | 442 ms | **444 ms** | 7.0 | 40% | 6.5 | `blue_lock/` |
| Berserk Vol. 1-41 (Manga B&N Asimétrico RTL) | RTL | 20 | 46.0 ms | 500 ms | **546 ms** | 14.2 | 80% | 8.2 | `berserk/` |