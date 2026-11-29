// ============================================================================
// 📚 DATOS MULTIIDIOMA DEL TUTORIAL: CALIBRACIÓN, LÍMITES, ABREVIATURAS Y TEATRO
// ============================================================================

const CALIBRACION_POR_IDIOMA = {
    "es": {
        "tituloDoc": "DOCUMENTO DE PRUEBA Y CALIBRACIÓN - LIRALOUD",
        "subtituloDoc": "LiraLoud • Lector y Asistente de Lectura Inteligente",
        "texto": "¡Bienvenido a LiraLoud! Este es tu documento interactivo de calibración. Haz clic en cualquier palabra para iniciar la lectura sincronizada con karaoke.",
        "palabraInicio": "¡Bienvenido",
        "badgeInicio": "🖱️ Clic izquierdo para leer",
        "palabraSalto": "interactivo",
        "badgeSalto": "🖱️ Clic derecho en 'interactivo'",
        "instruccionSalto": "Ahora, para empezar la lectura desde una palabra en específico en vez de hacerlo desde el inicio del párrafo, da <b>clic derecho</b> sobre la palabra y luego pulsa en <b>'Leer'</b>.",
        "saltoExito": "✨ <b>¡Excelente! Has aprendido a leer desde un punto fijo.</b> Observa cómo continúa la lectura desde esa palabra."
    },
    "en": {
        "tituloDoc": "TEST AND CALIBRATION DOCUMENT - LIRALOUD",
        "subtituloDoc": "LiraLoud • Intelligent Reading Assistant & TTS Reader",
        "texto": "Welcome to LiraLoud! This is your interactive calibration document. Click on any word to start synchronized reading with karaoke.",
        "palabraInicio": "Welcome",
        "badgeInicio": "🖱️ Left-click to read",
        "palabraSalto": "interactive",
        "badgeSalto": "🖱️ Right-click on 'interactive'",
        "instruccionSalto": "👉 <b>Step 3.2 (Fixed point):</b> <b>Right-click</b> on the word <b>'interactive'</b> indicated by the mouse to open the context menu. Then click on <b>'Read'</b> (highlighted in blue) to learn how to read from a fixed point.",
        "saltoExito": "✨ <b>Excellent! You learned to read from a fixed point.</b> Watch how reading continues from that word."
    },
    "fr": {
        "tituloDoc": "DOCUMENT D'ESSAI ET DE CALIBRATION - LIRALOUD",
        "subtituloDoc": "LiraLoud • Assistant de lecture intelligent et synthèse vocale",
        "texto": "Bienvenue sur LiraLoud ! Ceci est votre document interactif de calibration. Cliquez sur n'importe quel mot pour lancer la lecture synchronisée avec karaoké.",
        "palabraInicio": "Bienvenue",
        "badgeInicio": "🖱️ Clic gauche pour lire",
        "palabraSalto": "interactif",
        "badgeSalto": "🖱️ Clic droit sur 'interactif'",
        "instruccionSalto": "👉 <b>Étape 3.2 (Point fixe) :</b> Faites un <b>clic droit</b> sur le mot <b>'interactif'</b> pour ouvrir le menu, puis cliquez sur <b>'Lire'</b> (encadré en bleu) pour apprendre à lire à partir d'un point fixe.",
        "saltoExito": "✨ <b>Exactement ! Vous avez appris à lire à partir d'un point fixe.</b>"
    },
    "de": {
        "tituloDoc": "TEST- UND KALIBRIERUNGSDOKUMENT - LIRALOUD",
        "subtituloDoc": "LiraLoud • Intelligenter Leseassistent und Vorleser",
        "texto": "Willkommen bei LiraLoud! Dies ist Ihr interaktives Kalibrierungsdokument. Klicken Sie auf ein beliebiges Wort, um das synchrone Lesen mit Karaoke zu starten.",
        "palabraInicio": "Willkommen",
        "badgeInicio": "🖱️ Linksklick zum Lesen",
        "palabraSalto": "interaktives",
        "badgeSalto": "🖱️ Rechtsklick auf 'interaktives'",
        "instruccionSalto": "👉 <b>Schritt 3.2 (Fester Punkt):</b> <b>Rechtsklick</b> auf das Wort <b>'interaktives'</b> für das Kontextmenü, dann auf <b>'Lesen'</b> (blau umrandet) klicken, um ab einem festen Punkt zu lesen.",
        "saltoExito": "✨ <b>Genau! Sie haben gelernt, ab einem festen Punkt zu lesen.</b>"
    },
    "pt": {
        "tituloDoc": "DOCUMENTO DE TESTE E CALIBRAÇÃO - LIRALOUD",
        "subtituloDoc": "LiraLoud • Assistente de Leitura Inteligente",
        "texto": "Bem-vindo ao LiraLoud! Este é o seu documento interativo de calibração. Clique em qualquer palavra para iniciar a leitura sincronizada com karaokê.",
        "palabraInicio": "Bem-vindo",
        "badgeInicio": "🖱️ Clique com o botão esquerdo para ler",
        "palabraSalto": "interativo",
        "badgeSalto": "🖱️ Clique com o botão direito em 'interativo'",
        "instruccionSalto": "👉 <b>Passo 3.2 (Ponto fixo):</b> Clique com o <b>botão direito</b> na palavra <b>'interativo'</b> para abrir o menu contextual e selecione <b>'Ler'</b> (destacado em azul) para aprender a ler a partir de um ponto fixo.",
        "saltoExito": "✨ <b>Exato! Você aprendeu a ler a partir de um ponto fixo.</b>"
    },
    "it": {
        "tituloDoc": "DOCUMENTO DI PROVA E CALIBRAZIONE - LIRALOUD",
        "subtituloDoc": "LiraLoud • Assistente di lettura intelligente",
        "texto": "Benvenuto su LiraLoud! Questo è il tuo documento interattivo di calibrazione. Fai clic su qualsiasi parola per avviare la lettura sincronizada con karaoke.",
        "palabraInicio": "Benvenuto",
        "badgeInicio": "🖱️ Clic sinistro per leggere",
        "palabraSalto": "interattivo",
        "badgeSalto": "🖱️ Clic destro su 'interattivo'",
        "instruccionSalto": "👉 <b>Passo 3.2 (Punto fisso):</b> Fai <b>clic destro</b> sulla parola <b>'interattivo'</b> per aprire il menu, poi premi su <b>'Leggi'</b> (evidenziato in blu) per imparare a leggere da un punto fisso.",
        "saltoExito": "✨ <b>Esatto! Hai imparato a leggere da un punto fisso.</b>"
    },
    "zh": {
        "tituloDoc": "测试与校准文档 - LIRALOUD",
        "subtituloDoc": "LiraLoud • 智能阅读器与朗读助手",
        "texto": "欢迎使用 LiraLoud！这是您的交互式校准文档。点击任意词语即可开始同步卡拉OK式朗读。",
        "palabraInicio": "欢迎",
        "badgeInicio": "🖱️ 左键点击开始朗读",
        "palabraSalto": "交互式",
        "badgeSalto": "🖱️ 右键点击“交互式”",
        "instruccionSalto": "现在，若要从特定词语开始朗读，而不是从段落开头开始，请在该词语上<b>右键点击</b>，然后点击<b>“朗读”</b>。",
        "saltoExito": "✨ <b>太棒了！您已学会从指定位置开始朗读。</b>请观察朗读如何从该词语继续。"
    },
    "ru": {
        "tituloDoc": "ТЕСТОВЫЙ И КАЛИБРОВОЧНЫЙ ДОКУМЕНТ - LIRALOUD",
        "subtituloDoc": "LiraLoud • Умный ридер и ассистент для чтения",
        "texto": "Добро пожаловать в LiraLoud! Это ваш интерактивный калибровочный документ. Нажмите на любое слово, чтобы начать синхронизированное чтение с караоке-подсветкой.",
        "palabraInicio": "Добро",
        "badgeInicio": "🖱️ Левый клик для чтения",
        "palabraSalto": "интерактивный",
        "badgeSalto": "🖱️ Правый клик по «интерактивный»",
        "instruccionSalto": "Теперь, чтобы начать чтение с конкретного слова, а не с начала абзаца, нажмите <b>правой кнопкой мыши</b> по слову и выберите <b>«Читать»</b>.",
        "saltoExito": "✨ <b>Отлично! Вы научились запускать чтение с выбранной точки.</b> Посмотрите, как чтение продолжается прямо с этого слова."
    },
    "ar": {
        "tituloDoc": "مستند الاختبار والمعايرة - LIRALOUD",
        "subtituloDoc": "LiraLoud • قارئ ومساعد قراءة ذكي",
        "texto": "مرحبًا بك في LiraLoud! هذا هو مستند المعايرة التفاعلي الخاص بك. انقر على أي كلمة لبدء القراءة المتزامنة مع الكاريوكي.",
        "palabraInicio": "مرحبًا",
        "badgeInicio": "🖱️ انقر بزر الماوس الأيسر للقراءة",
        "palabraSalto": "التفاعلي",
        "badgeSalto": "🖱️ انقر بزر الماوس الأيمن على 'التفاعلي'",
        "instruccionSalto": "الآن، لبدء القراءة من كلمة محددة بدلًا من بداية الفقرة، انقر <b>بزر الماوس الأيمن</b> على الكلمة ثم اضغط على <b>'قراءة'</b>.",
        "saltoExito": "✨ <b>ممتاز! لقد تعلّمت القراءة من نقطة محددة.</b> لاحظ كيف تستمر القراءة من تلك الكلمة."
    },
    "hi": {
        "tituloDoc": "परीक्षण और कैलिब्रेशन दस्तावेज़ - LIRALOUD",
        "subtituloDoc": "LiraLoud • स्मार्ट रीडर और पठन सहायक",
        "texto": "LiraLoud में आपका स्वागत है! यह आपका इंटरैक्टिव कैलिब्रेशन दस्तावेज़ है। कराओके के साथ सिंक्रनाइज़्ड पठन शुरू करने के लिए किसी भी शब्द पर क्लिक करें।",
        "palabraInicio": "स्वागत",
        "badgeInicio": "🖱️ पढ़ने के लिए बायाँ क्लिक करें",
        "palabraSalto": "इंटरैक्टिव",
        "badgeSalto": "🖱️ 'इंटरैक्टिव' पर दायाँ क्लिक करें",
        "instruccionSalto": "अब, पैराग्राफ की शुरुआत के बजाय किसी विशिष्ट शब्द से पढ़ना शुरू करने के लिए शब्द पर <b>दायाँ क्लिक</b> करें और फिर <b>'पढ़ें'</b> पर क्लिक करें।",
        "saltoExito": "✨ <b>शानदार! आपने किसी निश्चित बिंदु से पढ़ना सीख लिया है।</b> देखें कि पठन उसी शब्द से कैसे जारी रहता है।"
    },
    "bn": {
        "tituloDoc": "পরীক্ষা ও ক্যালিব্রেশন নথি - LIRALOUD",
        "subtituloDoc": "LiraLoud • বুদ্ধিমান রিডার এবং পঠন সহায়ক",
        "texto": "LiraLoud-এ স্বাগতম! এটি আপনার ইন্টারেক্টিভ ক্যালিব্রেশন নথি। কারাওকে সিঙ্ক্রোনাইজড পড়া শুরু করতে যেকোনো শব্দে ক্লিক করুন।",
        "palabraInicio": "স্বাগতম!",
        "badgeInicio": "🖱️ পড়তে বাম ক্লিক করুন",
        "palabraSalto": "ইন্টারেক্টিভ",
        "badgeSalto": "🖱️ 'ইন্টারেক্টিভ'-এ ডান ক্লিক করুন",
        "instruccionSalto": "এখন, অনুচ্ছেদের শুরু থেকে না পড়ে কোনো নির্দিষ্ট শব্দ থেকে পড়া শুরু করতে, শব্দটির ওপর <b>ডান ক্লিক</b> করুন এবং তারপর <b>'পড়ুন'</b>-এ চাপুন।",
        "saltoExito": "✨ <b>দারুণ! আপনি নির্দিষ্ট কোনো বিন্দু থেকে পড়তে শিখেছেন।</b> দেখুন কীভাবে সেই শব্দ থেকে পড়া চলতে থাকে।"
    }
};

const DEMO_PASO4_POR_IDIOMA = {
    "es": {
        "tituloDoc": "REVISTA CIENTÍFICA • EDICIÓN ESPECIAL • LIRALOUD",
        "encabezado": "REVISTA CIENTÍFICA • VOLUMEN 12 • LIRALOUD",
        "col1Titulo": "Columna 1: Inicio",
        "col1Texto": "Esta es la primera columna. Al colocar un corte vertical divisorio, LiraLoud leerá todo este bloque de arriba a abajo, respetando la maquetación original sin saltar renglones.",
        "col2Titulo": "Columna 2: Desarrollo",
        "col2Texto": "Esta es la segunda columna central. Al terminar la columna 1, la voz pasará fluidamente aquí para continuar la lectura sin mezclar líneas contiguas.",
        "col3Titulo": "Columna 3: Conclusión",
        "col3Texto": "Esta es la tercera columna donde finaliza el artículo. Observa abajo el cuadro publicitario que puedes excluir de la lectura.",
        "anuncioTitulo": "PUBLICIDAD / NOTA A OMITIR",
        "anuncioTexto": "Haz clic y arrastra con Alt presionado para excluir este cuadro de la lectura.",
        "pieTexto": "— Página 42 — LiraLoud Reader —"
    },
    "en": {
        "tituloDoc": "SCIENTIFIC JOURNAL • SPECIAL EDITION • LIRALOUD",
        "encabezado": "SCIENTIFIC JOURNAL • VOLUME 12 • LIRALOUD",
        "col1Titulo": "Column 1: Beginning",
        "col1Texto": "This is the first column. By placing a vertical dividing cut, LiraLoud reads this entire block from top to bottom, respecting the layout without jumping sideways.",
        "col2Titulo": "Column 2: Development",
        "col2Texto": "This is the second center column. When column 1 finishes, reading transitions smoothly right here without mixing adjacent text lines.",
        "col3Titulo": "Column 3: Conclusion",
        "col3Texto": "This is the third column where the article concludes. Notice the ad box below which can be excluded from reading.",
        "anuncioTitulo": "AD / NOTE TO EXCLUDE",
        "anuncioTexto": "Click and drag while holding Alt to exclude this box from being read.",
        "pieTexto": "— Page 42 — LiraLoud Reader —"
    },
    "fr": {
        "tituloDoc": "REVUE SCIENTIFIQUE • ÉDITION SPÉCIALE • LIRALOUD",
        "encabezado": "REVUE SCIENTIFIQUE • VOLUME 12 • LIRALOUD",
        "col1Titulo": "Colonne 1 : Début",
        "col1Texto": "Ceci est la première colonne. En plaçant une découpe verticale, LiraLoud lira tout ce bloc de haut en bas sans mélanger les lignes.",
        "col2Titulo": "Colonne 2 : Suite",
        "col2Texto": "Ceci est la deuxième colonne centrale. Lorsque la colonne 1 se termine, la voix continue naturellement ici sans interruption.",
        "col3Titulo": "Colonne 3 : Conclusion",
        "col3Texto": "Ceci est la troisième colonne finale. Remarquez l'encadré publicitaire ci-dessous que vous pouvez exclure de la lecture.",
        "anuncioTitulo": "PUBLICITÉ / NOTE À IGNORER",
        "anuncioTexto": "Glissez avec Alt enfoncé pour exclure cette zone de la lecture.",
        "pieTexto": "— Page 42 — LiraLoud Reader —"
    },
    "de": {
        "tituloDoc": "WISSENSCHAFTLICHES JOURNAL • SONDERAUSGABE • LIRALOUD",
        "encabezado": "WISSENSCHAFTLICHES JOURNAL • BAND 12 • LIRALOUD",
        "col1Titulo": "Spalte 1: Beginn",
        "col1Texto": "Dies ist die erste Spalte. Durch einen vertikalen Schnitt liest LiraLoud diesen gesamten Block von oben nach unten ohne Fehler.",
        "col2Titulo": "Spalte 2: Weiterführung",
        "col2Texto": "Dies ist die mittlere Spalte. Nach Abschluss von Spalte 1 wechselt die Stimme fließend hierher, ohne Zeilen zu verwechseln.",
        "col3Titulo": "Spalte 3: Fazit",
        "col3Texto": "Dies ist die dritte Spalte zum Abschluss. Beachten Sie das Werbefeld unten, das von der Lesung ausgeschlossen werden kann.",
        "anuncioTitulo": "WERBUNG / ZU ÜBERSPRINGENDE NOTIZ",
        "anuncioTexto": "Ziehen Sie mit gedrückter Alt-Taste, um diesen Kasten auszuschließen.",
        "pieTexto": "— Seite 42 — LiraLoud Reader —"
    },
    "pt": {
        "tituloDoc": "REVISTA CIENTÍFICA • EDIÇÃO ESPECIAL • LIRALOUD",
        "encabezado": "REVISTA CIENTÍFICA • VOLUME 12 • LIRALOUD",
        "col1Titulo": "Coluna 1: Início",
        "col1Texto": "Esta é a primeira coluna. Ao colocar um corte vertical divisório, o LiraLoud lerá todo este bloco de cima a baixo com precisão.",
        "col2Titulo": "Coluna 2: Continuação",
        "col2Texto": "Esta é a segunda coluna central. Quando a coluna 1 terminar, a voz continuará fluentemente aqui sem misturar linhas vizinhas.",
        "col3Titulo": "Coluna 3: Conclusão",
        "col3Texto": "Esta é a terceira coluna final. Observe abaixo a caixa de anúncio que você pode excluir da leitura com Alt + clique.",
        "anuncioTitulo": "PUBLICIDADE / NOTA A IGNORAR",
        "anuncioTexto": "Arraste com a tecla Alt pressionada para excluir esta área da leitura.",
        "pieTexto": "— Página 42 — LiraLoud Reader —"
    },
    "it": {
        "tituloDoc": "RIVISTA SCIENTIFICA • EDIZIONE SPECIALE • LIRALOUD",
        "encabezado": "RIVISTA SCIENTIFICA • VOLUME 12 • LIRALOUD",
        "col1Titulo": "Colonna 1: Inizio",
        "col1Texto": "Questa è la prima colonna. Posizionando un taglio verticale, LiraLoud leggerà l'intero blocco dall'alto in basso con precisione.",
        "col2Titulo": "Colonna 2: Sviluppo",
        "col2Texto": "Questa è la seconda colonna centrale. Terminata la colonna 1, la voce passerà fluidamente qui senza confondere i righi.",
        "col3Titulo": "Colonna 3: Conclusione",
        "col3Texto": "Questa è la terza colonna finale. Nota in basso il riquadro dell'annuncio che puoi escludere dalla lettura.",
        "anuncioTitulo": "ANNUNCIO / NOTA DA ESCLUDERE",
        "anuncioTexto": "Trascina con il tasto Alt premuto per escludere questa casella dalla lettura.",
        "pieTexto": "— Pagina 42 — LiraLoud Reader —"
    },
    "zh": {
        "tituloDoc": "科学期刊 • 特别版 • LIRALOUD",
        "encabezado": "科学期刊 • 第 12 卷 • LIRALOUD",
        "col1Titulo": "第 1 栏：导言",
        "col1Texto": "这是第一栏。放置垂直分割线后，LiraLoud 会自上而下朗读整个区块，保持原始排版而不跨栏跳行。",
        "col2Titulo": "第 2 栏：正文",
        "col2Texto": "这是中间的第二栏。读完第 1 栏后，语音会流畅地过渡到这里继续朗读，不会混淆相邻栏的文本行。",
        "col3Titulo": "第 3 栏：结语",
        "col3Texto": "这是文章结尾的第三栏。请看下方的广告框，您可以将其从朗读范围中排除。",
        "anuncioTitulo": "广告 / 需跳过的注释",
        "anuncioTexto": "按住 Alt 键并点击拖拽，即可将此区域从朗读中排除。",
        "pieTexto": "— 第 42 页 — LiraLoud Reader —"
    },
    "ru": {
        "tituloDoc": "НАУЧНЫЙ ЖУРНАЛ • СПЕЦВЫПУСК • LIRALOUD",
        "encabezado": "НАУЧНЫЙ ЖУРНАЛ • ТОМ 12 • LIRALOUD",
        "col1Titulo": "Колонка 1: Введение",
        "col1Texto": "Это первая колонка. Если установить вертикальный разделитель, LiraLoud прочитает весь этот блок сверху вниз, сохраняя исходную вёрстку без перескока через строки.",
        "col2Titulo": "Колонка 2: Основная часть",
        "col2Texto": "Это вторая, центральная колонка. По завершении первой колонки голос плавно перейдёт сюда, продолжая чтение без смешивания соседних строк.",
        "col3Titulo": "Колонка 3: Заключение",
        "col3Texto": "Это третья колонка, где статья завершается. Обратите внимание на рекламный блок ниже — его можно исключить из чтения.",
        "anuncioTitulo": "РЕКЛАМА / БЛОК ДЛЯ ПРОПУСКА",
        "anuncioTexto": "Нажмите и перетащите рамку с зажатой клавишей Alt, чтобы исключить этот блок из чтения.",
        "pieTexto": "— Страница 42 — LiraLoud Reader —"
    },
    "ar": {
        "tituloDoc": "مجلة علمية • إصدار خاص • LIRALOUD",
        "encabezado": "مجلة علمية • المجلد 12 • LIRALOUD",
        "col1Titulo": "العمود 1: البداية",
        "col1Texto": "هذا هو العمود الأول. عند وضع فاصل عمودي، سيقرأ LiraLoud هذه الكتلة بالكامل من الأعلى إلى الأسفل، مع احترام التنسيق الأصلي دون القفز بين السطور.",
        "col2Titulo": "العمود 2: العرض",
        "col2Texto": "هذا هو العمود الثاني الأوسط. عند الانتهاء من العمود 1، سينتقل الصوت بسلاسة إلى هنا لمواصلة القراءة دون خلط السطور المتجاورة.",
        "col3Titulo": "العمود 3: الخاتمة",
        "col3Texto": "هذا هو العمود الثالث حيث ينتهي المقال. لاحظ في الأسفل مربع الإعلان الذي يمكنك استبعاده من القراءة.",
        "anuncioTitulo": "إعلان / ملاحظة للاستبعاد",
        "anuncioTexto": "انقر واسحب مع الضغط على Alt لاستبعاد هذا المربع من القراءة.",
        "pieTexto": "— صفحة 42 — قارئ LiraLoud —"
    },
    "hi": {
        "tituloDoc": "वैज्ञानिक पत्रिका • विशेष संस्करण • LIRALOUD",
        "encabezado": "वैज्ञानिक पत्रिका • अंक 12 • LIRALOUD",
        "col1Titulo": "स्तंभ 1: प्रारंभ",
        "col1Texto": "यह पहला स्तंभ है। ऊर्ध्वाधर विभाजक रेखा लगाने पर, LiraLoud इस पूरे ब्लॉक को ऊपर से नीचे तक पढ़ेगा और मूल लेआउट का पालन करते हुए पंक्तियाँ नहीं छोड़ेगा।",
        "col2Titulo": "स्तंभ 2: मुख्य भाग",
        "col2Texto": "यह दूसरा केंद्रीय स्तंभ है। स्तंभ 1 समाप्त होने पर, आवाज़ बिना आस-पास की पंक्तियों को मिलाए सहजता से यहाँ पढ़ना जारी रखेगी।",
        "col3Titulo": "स्तंभ 3: निष्कर्ष",
        "col3Texto": "यह तीसरा स्तंभ है जहाँ लेख समाप्त होता है। नीचे विज्ञापन बॉक्स देखें जिसे आप पठन से बाहर कर सकते हैं।",
        "anuncioTitulo": "विज्ञापन / छोड़ने योग्य नोट",
        "anuncioTexto": "इस बॉक्स को पठन से बाहर करने के लिए Alt दबाए रखते हुए क्लिक करें और खींचें।",
        "pieTexto": "— पृष्ठ 42 — LiraLoud Reader —"
    },
    "bn": {
        "tituloDoc": "বিজ্ঞান সাময়িকী • বিশেষ সংখ্যা • LIRALOUD",
        "encabezado": "বিজ্ঞান সাময়িকী • খণ্ড ১২ • LIRALOUD",
        "col1Titulo": "কলাম ১: সূচনা",
        "col1Texto": "এটি প্রথম কলাম। একটি উল্লম্ব বিভাজক রেখা বসালে LiraLoud লাইন এলোমেলো না করে মূল বিন্যাস মেনে পুরো ব্লকটি ওপর থেকে নিচে পড়বে।",
        "col2Titulo": "কলাম ২: বিস্তারিত",
        "col2Texto": "এটি মাঝের দ্বিতীয় কলাম। কলাম ১ শেষ হলে ভয়েস স্বচ্ছন্দ্যে এখানে চলে আসবে এবং পাশের লাইনের সাথে না মিশিয়ে পড়া চালিয়ে যাবে।",
        "col3Titulo": "কলাম ৩: উপসংহার",
        "col3Texto": "এটি তৃতীয় কলাম যেখানে নিবন্ধটি শেষ হয়। নিচে বিজ্ঞাপনের বক্সটি দেখুন, যা আপনি পড়া থেকে বাদ দিতে পারেন।",
        "anuncioTitulo": "বিজ্ঞাপন / বাদ দেওয়ার নোট",
        "anuncioTexto": "এই বক্সটি পড়া থেকে বাদ দিতে Alt চেপে ধরে ক্লিক করে টেনে আনুন।",
        "pieTexto": "— পৃষ্ঠা ৪২ — LiraLoud Reader —"
    }
};

const DEMO_ABREVIATURAS_POR_IDIOMA = {
    "es": {
        "tituloDoc": "DOCUMENTO DE SIGLAS Y ABREVIATURAS - LIRALOUD",
        "subtituloDoc": "Cooperación Internacional para la Salud y la Paz",
        "texto": "La OMS y la ONU son organizaciones internacionales que cooperan por la salud y la paz mundial.",
        "siglaEjemplo": "ONU",
        "significadoEjemplo": "Organización de las Naciones Unidas",
        "siglaExtra": "OMS",
        "significadoExtra": "Organización Mundial de la Salud",
        "textoExpandido": "La Organización Mundial de la Salud y la Organización de las Naciones Unidas son organizaciones internacionales que cooperan por la salud y la paz mundial."
    },
    "en": {
        "tituloDoc": "ABBREVIATIONS & ACRONYMS DEMO - LIRALOUD",
        "subtituloDoc": "International Cooperation for Health and Peace",
        "texto": "The WHO and the UN are international organizations that cooperate for global health and peace.",
        "siglaEjemplo": "UN",
        "significadoEjemplo": "United Nations",
        "siglaExtra": "WHO",
        "significadoExtra": "World Health Organization",
        "textoExpandido": "The World Health Organization and the United Nations are international organizations that cooperate for global health and peace."
    },
    "fr": {
        "tituloDoc": "DOCUMENT D'ABRÉVIATIONS ET SIGLES - LIRALOUD",
        "subtituloDoc": "Coopération Internationale pour la Santé et la Paix",
        "texto": "L'OMS et l'ONU sont des organisations internationales qui coopèrent pour la santé et la paix mondiale.",
        "siglaEjemplo": "ONU",
        "significadoEjemplo": "Organisation des Nations Unies",
        "siglaExtra": "OMS",
        "significadoExtra": "Organisation Mondiale de la Santé",
        "textoExpandido": "L'Organisation Mondiale de la Santé et l'Organisation des Nations Unies sont des organisations internationales qui coopèrent pour la santé et la paix mondiale."
    },
    "de": {
        "tituloDoc": "ABKÜRZUNGEN UND AKRONYME DEMO - LIRALOUD",
        "subtituloDoc": "Internationale Zusammenarbeit für Gesundheit und Frieden",
        "texto": "Die WHO und die UNO sind internationale Organisationen, die für weltweite Gesundheit und Frieden zusammenarbeiten.",
        "siglaEjemplo": "UNO",
        "significadoEjemplo": "Vereinten Nationen",
        "siglaExtra": "WHO",
        "significadoExtra": "Weltgesundheitsorganisation",
        "textoExpandido": "Die Weltgesundheitsorganisation und die Vereinten Nationen sind internationale Organisationen, die für weltweite Gesundheit und Frieden zusammenarbeiten."
    },
    "pt": {
        "tituloDoc": "DOCUMENTO DE SIGLAS E ABREVIATURAS - LIRALOUD",
        "subtituloDoc": "Cooperação Internacional para a Saúde e a Paz",
        "texto": "A OMS e a ONU são organizações internacionais que cooperam pela saúde e pela paz mundial.",
        "siglaEjemplo": "ONU",
        "significadoEjemplo": "Organização das Nações Unidas",
        "siglaExtra": "OMS",
        "significadoExtra": "Organização Mundial da Saúde",
        "textoExpandido": "A Organização Mundial da Saúde e a Organização das Nações Unidas são organizações internacionais que cooperam pela saúde e pela paz mundial."
    },
    "it": {
        "tituloDoc": "DOCUMENTO DI SIGLE E ABBREVIAZIONI - LIRALOUD",
        "subtituloDoc": "Cooperazione Internazionale per la Salute e la Pace",
        "texto": "L'OMS e l'ONU sono organizzazioni internazionali che cooperano per la salute e la pace mondiale.",
        "siglaEjemplo": "ONU",
        "significadoEjemplo": "Organizzazione delle Nazioni Unite",
        "siglaExtra": "OMS",
        "significadoExtra": "Organizzazione Mondiale della Sanità",
        "textoExpandido": "L'Organizzazione Mondiale della Sanità e l'Organizzazione delle Nazioni Unite sono organizzazioni internazionali che cooperano per la salute e la pace mondiale."
    },
    "ru": {
        "tituloDoc": "ДЕМОНСТРАЦИЯ АББРЕВИАТУР - LIRALOUD",
        "subtituloDoc": "Международное сотрудничество ради здоровья и мира",
        "texto": "ВОЗ и ООН — международные организации, сотрудничающие ради здоровья и мира во всем мире.",
        "siglaEjemplo": "ООН",
        "significadoEjemplo": "Организация Объединенных Наций",
        "siglaExtra": "ВОЗ",
        "significadoExtra": "Всемирная организация здравоохранения",
        "textoExpandido": "Всемирная организация здравоохранения и Организация Объединенных Наций — международные организации, сотрудничающие ради здоровья и мира во всем мире."
    },
    "zh": {
        "tituloDoc": "缩写词与简称演示 - LIRALOUD",
        "subtituloDoc": "促进健康与和平的国际合作",
        "texto": "世卫组织 和 联合国 是致力于全球健康与和平的国际组织。",
        "siglaEjemplo": "联合国",
        "significadoEjemplo": "联合国组织",
        "siglaExtra": "世卫组织",
        "significadoExtra": "世界卫生组织",
        "textoExpandido": "世界卫生组织 和 联合国组织 是致力于全球健康与和平的国际组织。"
    },
    "ja": {
        "tituloDoc": "略語と頭字語のデモ - LIRALOUD",
        "subtituloDoc": "健康と平和のための国際協力",
        "texto": "WHO と 国連 は世界の健康と平和のために協力する国際機関です。",
        "siglaEjemplo": "国連",
        "significadoEjemplo": "国際連合",
        "siglaExtra": "WHO",
        "significadoExtra": "世界保健機関",
        "textoExpandido": "世界保健機関 と 国際連合 は世界の健康と平和のために協力する国際機関です。"
    },
    "ar": {
        "tituloDoc": "مستند الاختصارات والرموز - LIRALOUD",
        "subtituloDoc": "التعاون الدولي من أجل الصحة والسلام",
        "texto": "تُعدّ WHO و UN منظمتين دوليتين تتعاونان من أجل الصحة والسلام العالميين.",
        "siglaEjemplo": "UN",
        "significadoEjemplo": "الأمم المتحدة",
        "siglaExtra": "WHO",
        "significadoExtra": "منظمة الصحة العالمية",
        "textoExpandido": "تُعدّ منظمة الصحة العالمية والأمم المتحدة منظمتين دوليتين تتعاونان من أجل الصحة والسلام العالميين."
    },
    "hi": {
        "tituloDoc": "संक्षिप्ताक्षर और संक्षेप दस्तावेज़ - LIRALOUD",
        "subtituloDoc": "स्वास्थ्य और शांति के लिए अंतरराष्ट्रीय सहयोग",
        "texto": "WHO और UN अंतरराष्ट्रीय संगठन हैं जो विश्व स्वास्थ्य और शांति के लिए सहयोग करते हैं।",
        "siglaEjemplo": "UN",
        "significadoEjemplo": "संयुक्त राष्ट्र",
        "siglaExtra": "WHO",
        "significadoExtra": "विश्व स्वास्थ्य संगठन",
        "textoExpandido": "विश्व स्वास्थ्य संगठन और संयुक्त राष्ट्र अंतरराष्ट्रीय संगठन हैं जो विश्व स्वास्थ्य और शांति के लिए सहयोग करते हैं।"
    },
    "bn": {
        "tituloDoc": "সংক্ষিপ্ত রূপ ও আদ্যক্ষর নথি - LIRALOUD",
        "subtituloDoc": "স্বাস্থ্য ও শান্তির জন্য আন্তর্জাতিক সহযোগিতা",
        "texto": "WHO এবং UN হলো আন্তর্জাতিক সংস্থা যারা বিশ্ব স্বাস্থ্য ও শান্তির জন্য একসাথে কাজ করে।",
        "siglaEjemplo": "UN",
        "significadoEjemplo": "জাতিসংঘ",
        "siglaExtra": "WHO",
        "significadoExtra": "বিশ্ব স্বাস্থ্য সংস্থা",
        "textoExpandido": "বিশ্ব স্বাস্থ্য সংস্থা এবং জাতিসংঘ হলো আন্তর্জাতিক সংস্থা যারা বিশ্ব স্বাস্থ্য ও শান্তির জন্য একসাথে কাজ করে।"
    }
};

const DEMO_TEATRO_POR_IDIOMA = {
    "es": {
        "tituloDoc": "GUIÓN TEATRAL Y DIÁLOGOS - LIRALOUD",
        "subtituloDoc": "Escena 1: Lectura Multi-Voz con Cásting de Personajes",
        "actorPreRegistrado": "Narrador:",
        "actorEjemploSinDosPuntos": "Alejandro",
        "actorEjemplo": "Alejandro:",
        "lineas": [
            "Narrador: La biblioteca estaba en silencio cuando se abrió la puerta.",
            "Alejandro: ¡Al fin encontré el manuscrito que estábamos buscando!"
        ]
    },
    "en": {
        "tituloDoc": "THEATER SCRIPT & DIALOGUE DEMO - LIRALOUD",
        "subtituloDoc": "Scene 1: Multi-Voice Reading with Character Casting",
        "actorPreRegistrado": "Narrator:",
        "actorEjemploSinDosPuntos": "Elena",
        "actorEjemplo": "Elena:",
        "lineas": [
            "Narrator: The library was completely silent when the door opened.",
            "Elena: I finally found the ancient manuscript we were looking for!"
        ]
    },
    "fr": {
        "tituloDoc": "SCÉNARIO THÉÂTRAL ET DIALOGUES - LIRALOUD",
        "subtituloDoc": "Scène 1 : Lecture Multi-Voix avec Distribution des Rôles",
        "actorPreRegistrado": "Narrateur:",
        "actorEjemploSinDosPuntos": "Elena",
        "actorEjemplo": "Elena:",
        "lineas": [
            "Narrateur: La bibliothèque était silencieuse quand la porte s'ouvrit.",
            "Elena: J'ai enfin trouvé le manuscrit que nous cherchions !"
        ]
    },
    "de": {
        "tituloDoc": "THEATERSKRIPT UND DIALOGE - LIRALOUD",
        "subtituloDoc": "Szene 1: Mehrstimmiges Lesen mit Rollenverteilung",
        "actorPreRegistrado": "Erzähler:",
        "actorEjemploSinDosPuntos": "Elena",
        "actorEjemplo": "Elena:",
        "lineas": [
            "Erzähler: Die Bibliothek war völlig still, als sich die Tür öffnete.",
            "Elena: Endlich habe ich das Manuskript gefunden, das wir gesucht haben!"
        ]
    },
    "pt": {
        "tituloDoc": "ROTEIRO TEATRAL E DIÁLOGOS - LIRALOUD",
        "subtituloDoc": "Cena 1: Leitura Multi-Voz com Elenco de Personagens",
        "actorPreRegistrado": "Narrador:",
        "actorEjemploSinDosPuntos": "Elena",
        "actorEjemplo": "Elena:",
        "lineas": [
            "Narrador: A biblioteca estava em silêncio quando a porta se abriu.",
            "Elena: Finalmente encontrei o manuscrito que estávamos procurando!"
        ]
    },
    "it": {
        "tituloDoc": "COPIONE TEATRALE E DIALOGHI - LIRALOUD",
        "subtituloDoc": "Scena 1: Lettura Multi-Voce con Casting dei Personaggi",
        "actorPreRegistrado": "Narratore:",
        "actorEjemploSinDosPuntos": "Elena",
        "actorEjemplo": "Elena:",
        "lineas": [
            "Narratore: La biblioteca era in silenzio quando si aprì la porta.",
            "Elena: Finalmente ho trovato il manoscritto che stavamo cercando!"
        ]
    },
    "zh": {
        "tituloDoc": "戏剧剧本与对话 - LIRALOUD",
        "subtituloDoc": "第 1 幕：角色配音多语音朗读",
        "actorPreRegistrado": "旁白：",
        "actorEjemploSinDosPuntos": "亚历山大",
        "actorEjemplo": "亚历山大：",
        "lineas": [
            "旁白：当门打开时，图书馆里一片寂静。",
            "亚历山大：我终于找到我们一直在寻找的手稿了！"
        ]
    },
    "ru": {
        "tituloDoc": "ТЕАТРАЛЬНЫЙ СЦЕНАРИЙ И ДИАЛОГИ - LIRALOUD",
        "subtituloDoc": "Сцена 1: Многоголосое чтение с распределением ролей",
        "actorPreRegistrado": "Рассказчик:",
        "actorEjemploSinDosPuntos": "Александр",
        "actorEjemplo": "Александр:",
        "lineas": [
            "Рассказчик: В библиотеке царила тишина, когда открылась дверь.",
            "Александр: Наконец-то я нашёл рукопись, которую мы искали!"
        ]
    },
    "ar": {
        "tituloDoc": "نص مسرحي وحوارات - LIRALOUD",
        "subtituloDoc": "المشهد 1: قراءة متعددة الأصوات مع توزيع أدوار الشخصيات",
        "actorPreRegistrado": "الراوي:",
        "actorEjemploSinDosPuntos": "أليخاندرو",
        "actorEjemplo": "أليخاندرو:",
        "lineas": [
            "الراوي: كانت المكتبة غارقة في الصمت عندما فُتح الباب.",
            "أليخاندرو: لقد وجدتُ أخيرًا المخطوطة التي كنا نبحث عنها!"
        ]
    },
    "hi": {
        "tituloDoc": "नाट्य स्क्रिप्ट और संवाद - LIRALOUD",
        "subtituloDoc": "दृश्य 1: पात्र कास्टिंग के साथ बहु-आवाज़ पठन",
        "actorPreRegistrado": "कथावाचक:",
        "actorEjemploSinDosPuntos": "अलेक्ज़ेंडर",
        "actorEjemplo": "अलेक्ज़ेंडर:",
        "lineas": [
            "कथावाचक: जब दरवाज़ा खुला तो पुस्तकालय में सन्नाटा छाया हुआ था।",
            "अलेक्ज़ेंडर: आखिरकार मुझे वह पांडुलिपि मिल गई जिसकी हम तलाश कर रहे थे!"
        ]
    },
    "bn": {
        "tituloDoc": "নাটকের পাণ্ডুলিপি ও সংলাপ - LIRALOUD",
        "subtituloDoc": "দৃশ্য ১: চরিত্রের কাস্টিংসহ মাল্টি-ভয়েস পঠন",
        "actorPreRegistrado": "বর্ণনাকারী:",
        "actorEjemploSinDosPuntos": "আলেকজান্ডার",
        "actorEjemplo": "আলেকজান্ডার:",
        "lineas": [
            "বর্ণনাকারী: দরজা খোলার সময় গ্রন্থাগারটি নীরব ছিল।",
            "আলেকজান্ডার: অবশেষে আমি সেই পাণ্ডুলিপিটি খুঁজে পেয়েছি যা আমরা খুঁজছিলাম!"
        ]
    }
};
