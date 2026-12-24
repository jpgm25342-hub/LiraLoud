; ============================================================
; LiraLoud - Instalador Multiidioma Inno Setup
; Compilar automatico: powershell -ExecutionPolicy Bypass -File construir_release.ps1
; Compilar manual:     "C:\Program Files (x86)\Inno Setup 6\ISCC.exe" Instalador_LiraLoud.iss
; ============================================================

#ifndef AppVersion
  #define AppVersion "2.1.0"
#endif
#ifndef DistDir
  #define DistDir "dist\LiraLoud"
#endif
#ifndef OutputBaseFilename
  #define OutputBaseFilename "LiraLoud_Setup"
#endif
#ifndef CompressionLevel
  #define CompressionLevel "lzma2/normal"
#endif

[Setup]
AppId={{7D3C6A14-5F9E-4B2A-9C71-8E2F0A4B1D55}
AppName=LiraLoud
AppVersion={#AppVersion}
AppVerName=LiraLoud {#AppVersion}
AppPublisher=Jose Pablo Gonzalez Macias
DefaultDirName={localappdata}\Programs\LiraLoud
DefaultGroupName=LiraLoud
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
OutputDir=installer
OutputBaseFilename={#OutputBaseFilename}
SetupIconFile=LiraLoud.ico
UninstallDisplayIcon={app}\LiraLoud.exe
UninstallDisplayName=LiraLoud
Compression={#CompressionLevel}
SolidCompression=yes
WizardStyle=modern
ShowLanguageDialog=yes
LanguageDetectionMethod=uilanguage
ArchitecturesInstallIn64BitMode=x64compatible
CloseApplications=yes
ChangesAssociations=yes
MinVersion=10.0.17763

[Languages]
Name: "spanish"; MessagesFile: "compiler:Languages\Spanish.isl"; LicenseFile: "licencias\TERMINOS_Y_CONDICIONES_es.txt"
Name: "english"; MessagesFile: "compiler:Default.isl"; LicenseFile: "licencias\TERMINOS_Y_CONDICIONES_en.txt"
Name: "french"; MessagesFile: "compiler:Languages\French.isl"; LicenseFile: "licencias\TERMINOS_Y_CONDICIONES_fr.txt"
Name: "german"; MessagesFile: "compiler:Languages\German.isl"; LicenseFile: "licencias\TERMINOS_Y_CONDICIONES_de.txt"
Name: "portuguese"; MessagesFile: "compiler:Languages\Portuguese.isl"; LicenseFile: "licencias\TERMINOS_Y_CONDICIONES_pt.txt"
Name: "arabic"; MessagesFile: "compiler:Languages\Arabic.isl"; LicenseFile: "licencias\TERMINOS_Y_CONDICIONES_ar.txt"
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"; LicenseFile: "licencias\TERMINOS_Y_CONDICIONES_ru.txt"

[CustomMessages]
; Espanol
spanish.TaskDesktopIcon=Crear icono en el escritorio
spanish.GroupAdditionalIcons=Iconos adicionales:
spanish.TaskPdfAssoc=Establecer LiraLoud como lector y editor de PDF predeterminado
spanish.GroupFileAssoc=Asociacion de archivos:
spanish.UninstallShortcut=LiraLoud - Desinstalar
spanish.LaunchNow=Iniciar LiraLoud ahora
; English
english.TaskDesktopIcon=Create a desktop shortcut
english.GroupAdditionalIcons=Additional icons:
english.TaskPdfAssoc=Set LiraLoud as the default PDF reader and editor
english.GroupFileAssoc=File associations:
english.UninstallShortcut=Uninstall LiraLoud
english.LaunchNow=Launch LiraLoud now
; Francais
french.TaskDesktopIcon=Creer un raccourci sur le bureau
french.GroupAdditionalIcons=Icones supplementaires :
french.TaskPdfAssoc=Definir LiraLoud comme lecteur et editeur PDF par defaut
french.GroupFileAssoc=Associations de fichiers :
french.UninstallShortcut=Desinstaller LiraLoud
french.LaunchNow=Lancer LiraLoud maintenant
; Deutsch
german.TaskDesktopIcon=Desktop-Verknuepfung erstellen
german.GroupAdditionalIcons=Zusaetzliche Symbole:
german.TaskPdfAssoc=LiraLoud als Standard-PDF-Reader und -Editor festlegen
german.GroupFileAssoc=Dateizuordnungen:
german.UninstallShortcut=LiraLoud deinstallieren
german.LaunchNow=LiraLoud jetzt starten
; Portugues
portuguese.TaskDesktopIcon=Criar atalho na area de trabalho
portuguese.GroupAdditionalIcons=Icones adicionais:
portuguese.TaskPdfAssoc=Definir LiraLoud como leitor e editor de PDF padrao
portuguese.GroupFileAssoc=Associacoes de arquivos:
portuguese.UninstallShortcut=Desinstalar LiraLoud
portuguese.LaunchNow=Iniciar LiraLoud agora
; Arabic
arabic.TaskDesktopIcon=إنشاء اختصار على سطح المكتب
arabic.GroupAdditionalIcons=رموز إضافية:
arabic.TaskPdfAssoc=تعيين LiraLoud كقارئ ومحرر PDF افتراضي
arabic.GroupFileAssoc=ربط الملفات:
arabic.UninstallShortcut=إلغاء تثبيت LiraLoud
arabic.LaunchNow=تشغيل LiraLoud الآن
; Russian
russian.TaskDesktopIcon=Создать ярлык на рабочем столе
russian.GroupAdditionalIcons=Дополнительные значки:
russian.TaskPdfAssoc=Сделать LiraLoud программой чтения и редактирования PDF по умолчанию
russian.GroupFileAssoc=Ассоциации файлов:
russian.UninstallShortcut=Удалить LiraLoud
russian.LaunchNow=Запустить LiraLoud сейчас

[Tasks]
Name: "desktopicon"; Description: "{cm:TaskDesktopIcon}"; GroupDescription: "{cm:GroupAdditionalIcons}"; Flags: unchecked
Name: "pdfassoc"; Description: "{cm:TaskPdfAssoc}"; GroupDescription: "{cm:GroupFileAssoc}"; Flags: unchecked

[Dirs]
Name: "{app}\piper_voices"

[Files]
; Aplicacion compilada (exe + _internal + web\LiraLoud.ico + ffmpeg ya preparado), excluyendo datos personales de pruebas locales
Source: "{#DistDir}\*"; DestDir: "{app}"; Excludes: "api_keys.json,ajustes_lectura.json,tutorial_estado.json,biblioteca.json,favoritos.json,voz_default.json,atajos.json,libros_reglas.json,prompts_personalizados.json,kokoro_blends.json,pocket_clones.json,hf_token.json,.hf_token,.github_token,traducciones_cache.json,traduccion_doc_memoria.json,*.map,_internal\web\src\*,*.log,*.log.*,*.lock,*.pyc,__pycache__\*,lira_db\*,lira_capturas\*,lira_notas\*,temp_converted\*,cache_layout\*,piper_voices\*,kokoro_models\*,pocket_models\*,whisper_models\*"; Flags: ignoreversion recursesubdirs createallsubdirs
; Documentacion legal y licencias traducidas
Source: "LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "TERMINOS_Y_CONDICIONES.txt"; DestDir: "{app}"; Flags: ignoreversion
Source: "licencias\TERMINOS_Y_CONDICIONES_*.txt"; DestDir: "{app}\licencias"; Flags: ignoreversion
; Configuraciones por defecto remitidas en el proyecto (no sobrescribe si el usuario ya personalizo al actualizar)
Source: "abreviaturas.json"; DestDir: "{app}"; Flags: onlyifdoesntexist
Source: "teatro.json"; DestDir: "{app}"; Flags: onlyifdoesntexist

[Registry]
; Registrar LiraLoud en "Abrir con..." y "Aplicaciones predeterminadas" de Windows (por usuario, sin requerir admin)
Root: HKCU; Subkey: "Software\Classes\Applications\LiraLoud.exe"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "LiraLoud — Lector y Editor de PDF"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Applications\LiraLoud.exe\SupportedTypes"; ValueType: string; ValueName: ".pdf"; ValueData: ""; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Applications\LiraLoud.exe\SupportedTypes"; ValueType: string; ValueName: ".epub"; ValueData: ""; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Applications\LiraLoud.exe\SupportedTypes"; ValueType: string; ValueName: ".docx"; ValueData: ""; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Applications\LiraLoud.exe\SupportedTypes"; ValueType: string; ValueName: ".doc"; ValueData: ""; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Applications\LiraLoud.exe\DefaultIcon"; ValueType: string; ValueData: "{app}\LiraLoud.exe,0"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Applications\LiraLoud.exe\shell\open"; ValueType: string; ValueName: "FriendlyAppName"; ValueData: "Abrir y editar en LiraLoud"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\Applications\LiraLoud.exe\shell\open\command"; ValueType: string; ValueData: """{app}\LiraLoud.exe"" ""%1"""; Flags: uninsdeletekey

; ProgID dedicado para documentos PDF en LiraLoud
Root: HKCU; Subkey: "Software\Classes\LiraLoud.PDF"; ValueType: string; ValueData: "Documento PDF (LiraLoud — Lector y Editor de PDF)"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\LiraLoud.PDF"; ValueType: string; ValueName: "FriendlyTypeName"; ValueData: "Documento PDF (LiraLoud — Lector y Editor de PDF)"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\LiraLoud.PDF\DefaultIcon"; ValueType: string; ValueData: "{app}\LiraLoud.exe,0"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\LiraLoud.PDF\shell\open"; ValueType: string; ValueData: "Abrir y editar con LiraLoud"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\Classes\LiraLoud.PDF\shell\open\command"; ValueType: string; ValueData: """{app}\LiraLoud.exe"" ""%1"""; Flags: uninsdeletekey

; Agregar LiraLoud a la lista de "Abrir con..." para .pdf
Root: HKCU; Subkey: "Software\Classes\.pdf\OpenWithProgids"; ValueType: string; ValueName: "LiraLoud.PDF"; ValueData: ""; Flags: uninsdeletevalue

; Capacidades oficiales para "Configuracion -> Aplicaciones predeterminadas" en Windows 10/11
Root: HKCU; Subkey: "Software\LiraLoud\Capabilities"; ValueType: string; ValueName: "ApplicationName"; ValueData: "LiraLoud — Lector y Editor de PDF"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\LiraLoud\Capabilities"; ValueType: string; ValueName: "ApplicationDescription"; ValueData: "Lector de documentos con voz neuronal, subrayado y editor de texto PDF."; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\LiraLoud\Capabilities\FileAssociations"; ValueType: string; ValueName: ".pdf"; ValueData: "LiraLoud.PDF"; Flags: uninsdeletekey
Root: HKCU; Subkey: "Software\RegisteredApplications"; ValueType: string; ValueName: "LiraLoud"; ValueData: "Software\LiraLoud\Capabilities"; Flags: uninsdeletevalue

; Si el usuario marca la casilla opcional en el instalador, establecer como predeterminado para .pdf
Root: HKCU; Subkey: "Software\Classes\.pdf"; ValueType: string; ValueData: "LiraLoud.PDF"; Tasks: pdfassoc; Flags: uninsdeletevalue

[Icons]
Name: "{autoprograms}\LiraLoud"; Filename: "{app}\LiraLoud.exe"; WorkingDir: "{app}"
Name: "{autodesktop}\LiraLoud"; Filename: "{app}\LiraLoud.exe"; WorkingDir: "{app}"; Tasks: desktopicon
Name: "{autoprograms}\{cm:UninstallShortcut}"; Filename: "{uninstallexe}"

[Run]
Filename: "{app}\LiraLoud.exe"; Description: "{cm:LaunchNow}"; Flags: nowait postinstall skipifsilent; WorkingDir: "{app}"

[UninstallDelete]
Type: filesandordirs; Name: "{app}\lira_db"
Type: filesandordirs; Name: "{app}\temp_converted"
Type: filesandordirs; Name: "{app}\cache_layout"
