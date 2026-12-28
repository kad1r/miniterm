<div align="center">

<img src="docs/icon.png" alt="miniterm" width="96" />

# miniterm

**Birden çok AI CLI oturumunu yan yana çalıştırmak için çok-workspace terminal.**

Claude Code, Gemini CLI ve benzerlerini tek pencerede, ızgara düzeninde,
workspace başına ayrı dizinde çalıştırır.

Windows · macOS · Linux — Tauri 2 + Svelte 5 + xterm.js

**Türkçe** · [English](README.md)

</div>

![2×2 bir workspace — iki Claude Code agent'ı, bir Gemini agent'ı ve bir kabuk, her panelin başlığında agent adı ve durumu (bitti, 2 alt ajanla çalışıyor, seni bekliyor); kenar çubuğundaki noktalar durumu workspace bazında özetler](docs/screenshots/tr/workspace-grid.png)

---

## Neden

Bir AI CLI'yı aynı anda birkaç repoda ya da aynı reponun birkaç dalında
çalıştırmak, elle açılmış bir yığın terminal sekmesi demek. Hangi sekmenin hangi
dizinde olduğunu, hangisinin hâlâ çalıştığını takip etmek size kalır.

miniterm bunu tersine çevirir: **workspace** tanımlarsınız — bir dizin, bir
ızgara düzeni, terminal başına bir araç — gerisini uygulama kurar. Workspace'ler arasında geçiş
yaptığınızda süreçler ölmez; arka planda çalışmaya devam eder ve geri
döndüğünüzde çıktı olduğu yerden sürer.

## Ne yapar

**Workspace'ler**
- Sol tarafta ağaç görünümü; klasörlerle 5 seviyeye kadar gruplama, sürükle-bırak
  ile taşıma
- Her workspace = bir dizin + 1–6 terminalden oluşan ızgara (1×2, 2×2, 2×3 …
  düzenler)
- **Her terminal kendi AI aracını seçer** — iki Claude paneli, bir Gemini paneli
  ve düz bir kabuk aynı ızgarada durabilir. Workspace'in aracı, kendi seçimi
  olmayanların varsayılanıdır
- Seçilen komut açılışta terminale yazılır, argüman olarak geçirilmez
- Bölme çizgileri sürüklenerek yeniden boyutlandırılır; oran workspace ile
  birlikte saklanır
- Kenar çubuğunda yazdıkça workspace'leri süzen bir **arama kutusu**, vurgu renkli
  yeni-workspace düğmesi ve her satırda canlı terminal sayısı gösteren durum
  noktaları var
- Kenar çubuğu daraltılabilir; daraldığında workspace'ler durum noktalı bir ikon
  rayına iner

**Oturumlar**
- Gizlenen workspace'lerin süreçleri yaşamaya devam eder
- Çıktı Rust tarafında oturum başına 256 KB'lık ring buffer'da tutulur; geri
  dönüldüğünde ekran bu tampondan yeniden çizilir
- Bir süreç ölünce panel kararır ve bilgi satırı basılır — Enter yeniden başlatır
- **Claude konuşmaları yeniden açılışta devam eder:** miniterm'i kapatıp açınca
  her Claude paneli `claude --resume` ile kaldığı konuşmadan başlar. Ajan durumu
  hook'unu gerektirir; Ayarlar → AI araçları'ndan kapatılabilir
- Kenar çubuğundaki nokta durumu gösterir: çalışıyor / kapandı / durdu; agent'lar
  için ayrıca bekliyor / bitti ama bakılmadı / çalışıyor (bkz. **Agent'lar**)

**Native terminal davranışı**
- `Ctrl+C` seçim varsa kopyalar, yoksa SIGINT gönderir — kopyalama seçimi
  tüketir, sonraki `Ctrl+C` yine kesme sinyalidir
- `Ctrl+V`, `Ctrl+Shift+V`, `Shift+Insert` yapıştırır; sağ tık menüsü de çalışır
- Dosya ya da klasör sürükleyip bırakınca tam yol imlece yazılır, kabuğa göre
  tırnaklanır (boşluklu Windows yolları, UNC yolları, POSIX tırnak kaçışları)
- `Ctrl` + `+` / `−` / `0` ve `Ctrl` + tekerlek yazı boyutunu değiştirir; pencere
  kromu değil yalnız terminal ölçeklenir
- `F2` seçili workspace'i yeniden adlandırır
- `Ctrl+1` … `Ctrl+9` kenar çubuğunda o sıradaki workspace'e geçer
- `Ctrl+Shift+F` odaktaki terminalde bir **arama çubuğu** açar: canlı eşleşme
  sayısı, büyük/küçük harf duyarlılığı, sonraki / önceki için `Enter` /
  `Shift+Enter`, kapatmak için `Esc`
- **Terminal çıktısındaki linkler tıklanabilir:** `Ctrl+Tık` bir `http(s)`
  linkini varsayılan tarayıcıda açar. Başka protokoller ve dosya yolları asla açılmaz

**Agent'lar**
- Her panel bir **agent adı** alır; başlıkta çip olarak görünür ve tüm
  workspace'ler arasında benzersizdir — önce Yunan tanrıları (Zeus, Hera,
  Athena…), sonra İskandinav (Odin, Thor, Loki…). Çipe çift tıklayıp
  yeniden adlandırabilirsiniz
- Her workspace'in ortak bir klasörü vardır: `roster.md` (kimler var, nasıl
  birlikte çalışılır), her panelin son çıktısını tutan `<Ad>.log` ve mesajlar
  için `inbox/<Ad>.md` — böylece bir agent diğerinin ne yaptığını okuyabilir ve
  ona iş devredebilir
- Panel başlığındaki **@** düğmesi prompt'a tek satırlık bir tanıtım yazar,
  Enter'a basmadan. Her kabuk `MINITERM_AGENT`, `MINITERM_WORKSPACE` ve
  `MINITERM_AGENTS_DIR` tanımlı olarak açılır
- **Ajan durumu:** her panel, agent'ının *çalıştığını*, *seni beklediğini* veya
  *bitirdiğini* ve çalışan alt ajan sayısını gösterir. Kenar çubuğundaki nokta en
  acil paneli izler — bekliyor (amber), bitti ama bakılmadı (vurgu rengi),
  çalışıyor (yeşil halka) — ve seni bekleyen panel, içine tıklayana kadar amber
  bir çerçeve alır. Claude Code bunu Ayarlar → AI araçları'ndan kurulan bir hook
  ile bildirir; miniterm `~/.claude/settings.json` dosyasına ne ekleyeceğini
  gösterir, önce dosyayı yedekler ve ancak onaylayınca yazar. Diğer araçlar
  çıktılarına göre aktif / boşta ipucu alır
- Gizli bir workspace'teki ya da miniterm arka plandayken bir agent seni
  beklediğinde veya bitirdiğinde **Windows bildirimi** çıkar ve görev çubuğu
  düğmesi yanıp söner, kısa bir **ses** de çalar (seni beklerken inen, bitince
  yükselen iki nota). Her biri Ayarlar → AI araçları'ndan kapatılabilir
- **Panel başlığında context ve maliyet:** bir Claude paneli context
  penceresinin ne kadar dolduğunu küçük bir göstergeyle ve konuşmanın API liste
  fiyatlarıyla ne tutacağını (alt ajanlar dahil) gösterir. Pro/Max aboneliğinde
  ödediğin tutar bu değildir; konuşmanın ne kadar ağır olduğunu gösteren bir ölçüdür
- **Bir bakışta git:** panel başlığı workspace klasörünün branch'ini, kaç
  dosyanın değiştiğini ve upstream'e göre kaç commit önde / geride olduğunu gösterir
- **Panel başına RAM:** başlık, panelde çalışan her şeyin ne kadar bellek
  tuttuğunu; durum çubuğu ise bunlar hariç miniterm'in kendi payını gösterir (Windows)

**Görev panosu**
- Her workspace'in kendi **kanban panosu** vardır — başlangıçta Yapılacak, Devam
  Ediyor, Test ve Tamamlandı; bölüm eklenir, yeniden adlandırılır, sıralanır,
  rengi değiştirilir ve silinir
- Kartlarda başlık, not, **etiketler** ve **bitiş tarihi** bulunur; bölümler
  arasında ve bölüm içinde sürüklenerek taşınır
- Pano açıkken terminaller arkada çalışmaya devam eder (bkz. **Görev panosu**)

**Arayüz**
- **Koyu ve açık tema**; kenar çubuğunun altındaki anahtardan geçilir, açılışlar
  arasında hatırlanır. Her terminal paleti anahtarı canlı izler, çalışan kabuklar
  yıkılmadan
- **Şeffaf pencere**: pencere opaklığını düşürünce masaüstü kenar çubuğunun ve
  terminallerin içinden görünür, istenirse bulanık — bkz.
  [Ayarlar → Görünüm](#ayarlar)
- Türkçe ve İngilizce; ilk açılışta sistem diline göre seçilir, Ayarlar →
  Görünüm'den değiştirilir
- Standart Windows başlık çubuğu yerine **kendi başlık çubuğu**: kenar çubuğuyla
  aynı renkte ince bir şerit; üzerinde etkin workspace'in adı, görev panosu
  düğmesi ve pencere düğmeleri bulunur. Sürükleme, çift tıkla büyütme ve kenara
  yaslama işletim sistemine bırakılır, yani yerel başlık çubuğundaki gibi çalışır
- Tema ve ayar kontrolleri kenar çubuğunun altında durur. Alttaki ince **durum
  çubuğu** kabuğu, oturum sayısını, yazı boyutunu ve dili gösterir
- Paneller yuvarlatılmış; odaklanmış panel vurgu renkli bir kenarla işaretlenir
- Kenar çubuğunun altındaki kum saati düğmesinde bir **pomodoro zamanlayıcı**
- Açılışta ve Ayarlar → Hakkında'dan GitHub'da yeni sürüm olup olmadığına bakar;
  güncelleme uygulamanın içinden indirilip kurulur
- WebGL renderer; bağlam kaybında sessizce canvas'a düşer
- Claude Code'a yazdığınız her mesajın puanı, token'ı, süresi ve modeliyle
  listelendiği bir **mesaj geçmişi** — bkz. [Mesaj geçmişi](#mesaj-geçmişi)
- **Geist** (arayüz) ve **JetBrains Mono** (terminaller) gömülü gelir, sistem
  fontlarına bağımlı değildir. **Kenar çubuğunun fontlarını siz seçersiniz:**
  gömülü 20 Google Fonts fontundan biri ya da makinede yüklü herhangi bir font

## Kimlik bilgileri

miniterm **hiçbir sır saklamaz.** Oturum açma işini AI CLI'larının kendisi yapar;
miniterm yalnız çalıştırılacak komut metnini tutar. Config dosyası düz metindir
ve içinde token bulunmaz.

## Kurulum

Kurulum dosyasını [son sürümden](https://github.com/kad1r/miniterm/releases/latest)
indirip çalıştırın. Kayıtlı workspace'leriniz ve ayarlarınız yükseltmeden
etkilenmez; yalnızca programı bilerek kaldırdığınızda silinirler.

### "Windows protected your PC"

Kurulumu ilk çalıştırdığınızda Windows mavi bir SmartScreen penceresi gösterir:

> Windows Defender SmartScreen prevented an unrecognized app from starting.
> **Publisher: Unknown publisher**

**More info**, ardından **Run anyway** deyin.

Bunun sebebi kurulum dosyasının **kod imzalı olmaması**. İmzalamak ticari bir
sertifika otoritesinden alınan, her yıl yenilenen bir sertifika gerektiriyor;
proje şu an bu masrafı taşımıyor. Yani uyarı beklenen bir durum, bir sorunun
işareti değil. Bir ikiliye hiç güvenmek istemiyorsanız, her sürüm aşağıdaki
adımlarla kaynaktan derlenebilir.

### Kaynaktan derleme

Gereksinimler: Node 20+, Rust stable, platformunuzun Tauri 2
[önkoşulları](https://tauri.app/start/prerequisites/).

```bash
npm install
npm run tauri dev
```

Sürüm derlemesi:

```bash
npm run tauri build
```

## İlk workspace

Boş bir kurulumda kenar çubuğu sizi tek bir işe yönlendirir:

![Workspace'i olmayan boş kenar çubuğu](docs/screenshots/tr/empty-state.png)

**+** düğmesi tek ekranlık sihirbazı açar — dizin, ad, kabuk, AI aracı, terminal
sayısı ve ızgara düzeni aynı yerde. Kayıtlı dizinler ve son kullanılanlar tek
tıkla doldurulur; zorunlu tek alan dizindir.

![Tek ekranlık yeni workspace sihirbazı](docs/screenshots/tr/new-workspace.png)

Birden fazla terminal istediğinizde her terminal için bir satır çıkar, her biri
kendi aracını seçer. Dokunmazsanız hepsi workspace'in aracını izler; birini
değiştirirseniz yalnız o panel değişir. Sonradan "terminal ekle" dediğinizde de
aynı seçim eklenen paneller için sunulur — çalışmakta olanlar açıldıkları araçla
kalır.

**Oluştur**'a bastığınızda ızgara kurulur, her terminal kendi komutuyla açılır.

## Görev panosu

Başlık çubuğundaki pano simgesi, etkin workspace'i terminalleri ile görev panosu
arasında değiştirir; kenar çubuğunda bir workspace'e sağ tıklamak da aynı seçeneği
sunar. Pano açıkken başka bir workspace seçildiğinde onun panosu gösterilir.

- **Bölümler** Yapılacak, Devam Ediyor, Test ve Tamamlandı olarak başlar. **Bölüm
  ekle** yenisini ekler; bölümün **⋯** menüsü yeniden adlandırır, sola ya da sağa
  taşır veya siler. Silinen bölümün kartları atılmaz, yandaki bölüme taşınır.
  Bölüm adının yanındaki nokta rengini sırayla değiştirir
- **Kartlar** bölümün altından eklenir — başlığı yazıp Enter'a basın, sıradakini
  yazın. Karta tıklayınca başlığı ve notu düzenlenir ya da kart silinir
- **Etiketler** kart düzenleyicide yazılır, Enter ya da virgülle onaylanır; panoda
  kullanılmış etiketler tek tıkla eklenecek öneriler olarak çıkar. Etiketin rengi
  adından gelir, yani aynı etiket her yerde aynı görünür
- **Bitiş tarihi** kartta bir rozet olarak görünür: tarih geçtiyse kırmızı, bugün
  ya da iki gün içindeyse sarı

Pano, workspace'iyle birlikte config dosyasında saklanır ve yalnızca workspace
silindiğinde gider.

![Yapılacak, Devam Ediyor, Test ve Tamamlandı bölümleriyle bir workspace'in görev panosu; kartlarda etiketler ve bitiş tarihleri, geçmiş olan kırmızı](docs/screenshots/tr/task-board.png)

## Mesaj geçmişi

Kenar çubuğunun altındaki konuşma balonu düğmesi, bu makinede Claude Code'a
yazdığınız her mesajı listeler — her projeden, her session'dan, miniterm'den
öncekiler dahil. Claude Code'un `~/.claude/projects` altındaki kendi kayıtlarını
okur, oraya hiçbir şey yazmaz; hook gerekmez.

- **Her satırda** mesaj, gönderildiği zaman, proje, session başlığı ve model;
  yanında puan rozeti, toplam token ve yanıtın ne kadar sürdüğü
- **Satıra tıklayınca** mesajın tamamı ve kırılımı: boyut boyut puan ve öneri;
  girdi / çıktı / cache okuma / cache yazma / subagent token'ları; ilk yanıta ve
  turun sonuna kadar geçen süre; model ve tool çağrıları; session'ın id'si,
  klasörü ve branch'i. **Sadece bu session** listeyi o session'a daraltır
- Metne, projeye ve modele göre **arama ve filtre**; tarihe, puana, token'a ya
  da süreye göre **sıralama**. Üstteki rakamlar filtreyi izler
- **Modeller** sekmesi her modeli toplar: tüm token'lardaki payı, yönettiği
  mesajlar, ana ve subagent çağrıları, ortalama puan ve medyan yanıt süresi. Bir
  modele tıklayınca mesajları listelenir
- **Puan** (0–100: netlik, bağlam, kapsam, doğrulanabilirlik; her biri 25)
  prompt-score Claude Code mod'u ile aynı sezgisel hesaptır. Çok kısa mesajlar,
  slash komutları ve basit onaylar puanlanmaz

Kayıtlar yüzlerce megabayta ulaşabilir. Arka uçta paralel okunur ve önbelleğe
alınır; geçmiş yeniden açıldığında yalnızca büyüyen session'lar tekrar okunur.

![Mesaj geçmişi: her mesaj için puan, token ve yanıt süresi, üstte toplamlar](docs/screenshots/tr/message-log.png)

![Modeller sekmesi: her modelin token payı, yönettiği mesajlar, çağrılar, ortalama puan ve medyan yanıt süresi](docs/screenshots/tr/message-log-models.png)

## Pomodoro

Kenar çubuğunun altındaki kum saati bir odak zamanlayıcısı açar: 25 dk, 45 dk,
1 sa ya da kendi sürenizi seçin, sonra başlatın, duraklatın ya da sıfırlayın.
Çalışırken alt kısmın üstüne sabitlenen bir satır kalan süreyi gösterir; satırın
kenarı süre ilerledikçe kırmızıdan yeşile doğru çizilir. Bitişi kısa bir zil
sesi ve bildirim haber verir.

![Oturum ortasında pomodoro paneli ve kenar çubuğundaki sabit geri sayım satırı](docs/screenshots/tr/pomodoro.png)

## Ayarlar

**AI araçları** — bir terminalin açılabileceği komutlar. Önizleme, komutun
argüman olarak değil kabuğa yazılarak çalıştırıldığını gösterir. Listenin altındaki
**Ajan durumu** bölümü Claude Code hook'unu kurar veya kaldırır; Windows bildirimini,
görev çubuğu yanıp sönmesini ve sesi (**Dene** düğmesiyle) açıp kapatır, Claude
panellerinin bir sonraki açılışta konuşmalarına devam edip etmeyeceğini belirler.

![AI araçları sekmesi](docs/screenshots/tr/settings-ai-tools.png)

**Dizinler** — sihirbazda çip olarak çıkan kısayollar, altında son kullanılanlar.

![Dizin kısayolları sekmesi](docs/screenshots/tr/settings-directories.png)

**Terminal** — kendi kabuğunu seçmemiş workspace'lerin kullanacağı varsayılan.
Kabuklar diskten taranarak bulunur, elle yol girmek gerekmez.

![Varsayılan kabuk sekmesi](docs/screenshots/tr/settings-terminal.png)

**Görünüm** — dil ve yazı ölçeği. Ölçek arayüzü ve açık terminalleri birlikte
büyütür; kutular ve boşluklar sabit kalır.

**Pencere opaklığı** %30 ile %100 arasında ayarlanır. %100'ün altında pencere
şeffaflaşır: kenar çubuğu, terminaller (yazı alanı dahil) ve arka plan masaüstünü
gösterir; diyaloglar, menüler ve giriş alanları okunabilir kalsın diye opak kalır.
Paneller ve başlık çubukları, arka plandan ayrışsın diye ince açık bir kenarı olan
renkli cama dönüşür. Arkada ne görüneceğini
**arka plan efekti** belirler:

- **Bulanık** (Acrylic) — pencerenin arkasındaki her şey, bulanıklaştırılmış
- **Mica** — duvar kağıdından alınan yumuşak bir renk tonu; GPU'ya daha hafif
- **Yok** — bulanıklık olmadan düz şeffaflık

%100'de hiçbir efekt uygulanmaz, yani varsayılan görünüm ve hız değişmez. Bulanık
ve Mica için Windows'taki **Saydamlık efektleri** anahtarının açık olması gerekir
(Ayarlar → Kişiselleştirme → Renkler). Kapalıysa Windows bunları düz gri çizer;
miniterm bu durumda düz şeffaflığa geçer ve anahtarın nerede olduğunu söyler.

**Kenar çubuğu fontu** için iki seçici var: biri yazılar, diğeri rakamlar (sürüm,
pomodoro süresi, sayaçlar) için monospace. Her ikisi de 20 popüler Google Fonts
fontunu listeler — Inter, Roboto, Open Sans, Montserrat, Nunito, Raleway, Work
Sans, DM Sans, Manrope, Source Sans 3, Noto Sans, IBM Plex Sans, Rubik, Plus
Jakarta Sans, Geist ve monospace olarak Roboto Mono, JetBrains Mono, Fira Code,
Source Code Pro, Geist Mono — her biri kendi fontuyla gösterilir. Gömülü gelirler,
internet gerekmez ve yalnızca seçilen yüklenir. **Sistem fontu…** makinede yüklü
fontları önerir, elle yazılan bir adı da kabul eder. Önizleme sonucu gösterir;
varsayılan Roboto ile Roboto Mono'dur.

![Görünüm sekmesi: tema, dil, yazı boyutu ve canlı önizlemeli kenar çubuğu font seçicileri](docs/screenshots/tr/settings-appearance.png)

**Hakkında** — kurulu sürüm, o sürümdeki değişiklikler ve güncellemeleri
denetleyen bir düğme.

![Sürüm notlarıyla Hakkında sekmesi](docs/screenshots/tr/settings-about.png)

## Mimari

```
src/
  store/    Saf durum mantığı — ağaç, düzen, oturumlar, config
  term/     xterm yardımcıları — pano, yol tırnaklama, çıkış bildirimi
  i18n/     TR/EN metin tablosu; eksik anahtar derleme hatası verir
  ipc/      Tauri komut sarmalayıcıları
  lib/      Svelte 5 bileşenleri (runes)
src-tauri/  Rust arka uç — PTY yaşam döngüsü, ring buffer, config G/Ç, ajan durumu
            izleyicisi, Claude Code hook kurulumu, mesaj geçmişi için kayıt
            okuyucu
```

İş mantığı Svelte'den ayrı saf modüllerde durur; bileşenler yalnız bağlar. Bu
yüzden testlerin neredeyse tamamı DOM'suz çalışır.

## Testler

```bash
npm test                      # TypeScript birim testleri (vitest)
npm run check                 # svelte-check + tsc
cd src-tauri && cargo test    # Rust birim + entegrasyon testleri
```

Bazı testler **global kısıt kilidi**dir: `SAVE_DEBOUNCE_MS` değeri ya da pencere
yıkma yetkisinin capability dosyasında bulunması gibi, sessizce kaybolduğunda
hata bırakmayan sabitleri korurlar. Kırılırlarsa değişikliğin kasıtlı olduğunu
doğrulayın.

## Geliştirme notları

### Windows GNU toolchain

Bu depo `x86_64-pc-windows-gnu` ile derlenir. `src-tauri/.cargo/config.toml`
makineye özgü mutlak yollar içerdiği için sürüm kontrolüne dahil edilmez;
kurulum adımları `docs/superpowers/plans/2026-09-07-miniterm.md` Task 1'dedir.

### Tasarım ve plan

- Tasarım: `docs/superpowers/specs/2026-09-07-miniterm-design.md`
- Uygulama planı: `docs/superpowers/plans/2026-09-07-miniterm.md`
- Kabul doğrulaması: `docs/verification/`
