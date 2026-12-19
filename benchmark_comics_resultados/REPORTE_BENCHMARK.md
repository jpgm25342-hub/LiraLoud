# Benchmark de Deteccion de Texto en Comics y Manga (CPU ONNX)

Paginas evaluadas: **6** (150 DPI, `CPUExecutionProvider`, 4 hilos).

## 1. Resumen de Velocidad Promedio por Pagina

| Modelo | Peso | Deteccion (ms) | OCR (ms) | Total (ms) | Cajas/pag | Palabras/pag | Soporte Traduccion/Inpainting |
|---|---:|---:|---:|---:|---:|---:|---|
| DocLayout-YOLO (Actual) | 38.0 MB | 711 ms | 1491 ms | **2202 ms** | 1.0 | 58.5 | No (solo layout libros) |
| RT-DETR v4-s INT8 | 10.6 MB | 135 ms | 5034 ms | **5169 ms** | 10.7 | 70.2 | Solo cajas (necesita borrado por caja) |
| RT-DETR INT8 | 41.8 MB | 402 ms | 3901 ms | **4304 ms** | 11.2 | 69.2 | Solo cajas (necesita borrado por caja) |
| Comic-Text-Detector | 90.3 MB | 856 ms | 4030 ms | **4886 ms** | 12.3 | 75.5 | Si (mascara de pixel exacta para inpainting) |

## 2. Detalle por Pagina y Evidencia Visual

### Invincible (Cómic Occidental Color) — Pagina 3 (LTR, 640x989)
- Comparativa 2x2: `imagenes/invincible_comic_p3_comparativa.png`
- Preview traduccion/inpainting: `imagenes/invincible_comic_p3_traduccion_preview.png`

| Modelo | Det (ms) | OCR (ms) | Total (ms) | Cajas | Palabras | Primeros textos en orden |
|---|---:|---:|---:|---:|---:|---|
| DocLayout-YOLO (Actual) | 654 | 2430 | 3084 | 1 | 110 | HOWGOOPITFEELS / YOUHAVE NO IPEA / EVERYTHING. / TELLME |
| RT-DETR v4-s INT8 | 159 | 11791 | 11950 | 19 | 139 | I'VE PRETTY BEEN NERVOUS ABOUT THIS. / YOU HAVENO IPEA TOFINALLYGET THAT HOW GOOPTFECLS OFFMYCHEST.I'M SO HAPP |
| RT-DETR INT8 | 397 | 6088 | 6486 | 20 | 137 | I'VE PRETTY BEEN NERVOUS ABOUT THIS. / YOU HAVENO IPEA HOW GOOPTFECLS TO FINALLY GET THAT OFFMYCHEST.I'M SOHAP |
| Comic-Text-Detector | 1028 | 6349 | 7378 | 19 | 151 | I'VE PRETTY BEEN NERVOUS ABOUT THIS. / YOU HAVE NO IPEA HOWGOOPITFEELS TO FINALLY GET THAT OFF SOHAPPY YOU'RE  |

### Invincible (Cómic Occidental Color) — Pagina 6 (LTR, 640x1000)
- Comparativa 2x2: `imagenes/invincible_comic_p6_comparativa.png`
- Preview traduccion/inpainting: `imagenes/invincible_comic_p6_traduccion_preview.png`

| Modelo | Det (ms) | OCR (ms) | Total (ms) | Cajas | Palabras | Primeros textos en orden |
|---|---:|---:|---:|---:|---:|---|
| DocLayout-YOLO (Actual) | 677 | 2029 | 2705 | 1 | 89 | TOYOU.ISTILL / ICAN SHOWIT / ANYWAY--MYPAD / SAW ME IN THAT |
| RT-DETR v4-s INT8 | 136 | 10508 | 10644 | 15 | 118 | TOYOU.ISTILL ICAN SHOW IT HAVE ITAT HONE... EXCEPTTHE GLOVES.MY MOMUSED THOSE ON PISHES... / ANYWAY--MYPAD SAW |
| RT-DETR INT8 | 399 | 9621 | 10020 | 15 | 113 | ICAN SHOW IT TOYOU.ISTILL HAVE IT AT HOME... EXCEPTTHE GLOVES.MY MOMUSED THOSE ON PISHES... / ANYWAY--MYPAD SA |
| Comic-Text-Detector | 821 | 8384 | 9205 | 14 | 127 | ICAN SHOW IT HAVE ITAT HOME... TOYOU.ISTILL EXCEPTTHE GLOVES.MY MOMUSED THOSE ON PISHES... / ANYWAY--MYPAD SAW |

### Witch Hat Atelier (Manga B&N Detallado) — Pagina 4 (RTL, 2000x2871)
- Comparativa 2x2: `imagenes/witch_hat_manga_p4_comparativa.png`
- Preview traduccion/inpainting: `imagenes/witch_hat_manga_p4_traduccion_preview.png`

| Modelo | Det (ms) | OCR (ms) | Total (ms) | Cajas | Palabras | Primeros textos en orden |
|---|---:|---:|---:|---:|---:|---|
| DocLayout-YOLO (Actual) | 764 | 1620 | 2383 | 1 | 61 | OUTSIDE OF THE / ORDER, I AM ONE / OF THE WISE, / BETTER KNOWN |
| RT-DETR v4-s INT8 | 127 | 2467 | 2594 | 9 | 62 | OUTSIDE OF THE ORDER, I AM ONE OF THE WISE, BETTER KNOWN AS THE WISE IN PRINCIPLES. / I DON'T BELIEVE WE'VE EY |
| RT-DETR INT8 | 386 | 2270 | 2656 | 9 | 61 | OUTSIDE OF THE ORDER, I AM ONE OF THE WISE, BETTER KNOWN AS THE WISE IN PRINCIPLES. / I DON'T BELIEVE WE'VE EY |
| Comic-Text-Detector | 839 | 2416 | 3255 | 9 | 62 | OUTSIDE OF THE ORDER, I AM ONE OF THe WISE, BETTER KNOWN AS THE WISE I1 PRINCIPLES. / 1 DON'T BELIEVE WE'VE EY |

### Witch Hat Atelier (Manga B&N Detallado) — Pagina 7 (RTL, 2000x2871)
- Comparativa 2x2: `imagenes/witch_hat_manga_p7_comparativa.png`
- Preview traduccion/inpainting: `imagenes/witch_hat_manga_p7_traduccion_preview.png`

| Modelo | Det (ms) | OCR (ms) | Total (ms) | Cajas | Palabras | Primeros textos en orden |
|---|---:|---:|---:|---:|---:|---|
| DocLayout-YOLO (Actual) | 750 | 1044 | 1794 | 1 | 56 | I SHOULDN'T / I SHOULD'VE / HAVE WAITED / DELIVERED |
| RT-DETR v4-s INT8 | 129 | 1544 | 1673 | 8 | 56 | THAT WRETCHED ANCIENT BASTARD... / I 5 SHOULDN'T HAVE WAITED UNTIL THE FESTIVITIES WERE OVER TO PUNISH HIM. /  |
| RT-DETR INT8 | 426 | 1737 | 2163 | 9 | 56 | THAT WRETCHED ANCIENT BASTARD... / I SHOULDN'T HAYE WAITED UNTIL THE FESTIVITIES WERE OVER TO PUNISH HIM. / I  |
| Comic-Text-Detector | 825 | 1698 | 2524 | 9 | 61 | THAT WRETCHED ANCIENT BASTARD. / I SHOULDN'T HAVE WAITED UNTIL THE FESTIVITIES WERE OVER TO PUNIsh HIM. / I SH |

### Mieruko-chan Cap. 1 (MangaDex) — Pagina 4 (RTL, 1524x2188)
- Comparativa 2x2: `imagenes/mieruko_manga_p4_comparativa.png`
- Preview traduccion/inpainting: `imagenes/mieruko_manga_p4_traduccion_preview.png`

| Modelo | Det (ms) | OCR (ms) | Total (ms) | Cajas | Palabras | Primeros textos en orden |
|---|---:|---:|---:|---:|---:|---|
| DocLayout-YOLO (Actual) | 704 | 857 | 1561 | 1 | 7 | HEY. / ME? / CAN / OH |
| RT-DETR v4-s INT8 | 132 | 2791 | 2923 | 8 | 22 | .HEY.. / CAN you SEE ME? / CAN / OH IFORGOT TO REPLY. |
| RT-DETR INT8 | 397 | 2618 | 3015 | 9 | 23 | .HEY.. / CAN you SEE ME? / CAN / OH IFORGOT TO REPLY. |
| Comic-Text-Detector | 815 | 2515 | 3330 | 7 | 22 | HEY. / CAN you SEE ME? / CAN / OH IFORGOT TO REPLY. |

### Mieruko-chan Cap. 1 (MangaDex) — Pagina 8 (RTL, 1524x2188)
- Comparativa 2x2: `imagenes/mieruko_manga_p8_comparativa.png`
- Preview traduccion/inpainting: `imagenes/mieruko_manga_p8_traduccion_preview.png`

| Modelo | Det (ms) | OCR (ms) | Total (ms) | Cajas | Palabras | Primeros textos en orden |
|---|---:|---:|---:|---:|---:|---|
| DocLayout-YOLO (Actual) | 716 | 966 | 1681 | 1 | 28 | SHIT. / 0 / SHIT. / CAN'T |
| RT-DETR v4-s INT8 | 125 | 1104 | 1229 | 5 | 24 | SHIT. SHIT. SHIT. / CAN'T TAKE THIS. / DON'T REACT. CANDO THIS! / CALM DOWN, IT'S OKAY... |
| RT-DETR INT8 | 408 | 1075 | 1483 | 5 | 25 | SHIT. SHIT. SHIT. / CAN'T TAKE THIS. / DON'T hiti REACT. CANDO THIS! / CALM DOWN, IT'S OKAY... |
| Comic-Text-Detector | 810 | 2816 | 3626 | 16 | 30 | 1 / 0 / SHIT. SHIT. SHIT. / CAN'T TAKE THIS. |
