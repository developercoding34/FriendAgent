# 💬 Kullanım Rehberi / Usage Guide

> **TR:** Arkadaş Agent'ı etkin şekilde kullanmak için kapsamlı rehber.  
> **EN:** Comprehensive guide to using Friend Agent effectively.

---

## İçindekiler / Table of Contents

1. [Temel Kullanım](#1-temel-kullanım--basic-usage)
2. [Çıkış Komutları](#2-çıkış-komutları--exit-commands)
3. [Hafıza Özellikleri](#3-hafıza-özellikleri--memory-features)
4. [Örnek Sohbet Akışları](#4-örnek-sohbet-akışları--example-conversations)
5. [İpuçları ve En İyi Pratikler](#5-i̇puçları-ve-en-i̇yi-pratikler--tips--best-practices)
6. [Sınırlamalar](#6-sınırlamalar--limitations)

---

## 1. Temel Kullanım / Basic Usage

### Uygulamayı Başlatma

```bash
npm start
```

### Karşılama Ekranı

Uygulama başlatıldığında bir karşılama banner'ı görürsünüz:

```
╔══════════════════════════════════════════╗
║        🤖 Arkadaş Agent'a Hoş Geldiniz! ║
║   Sohbet etmek için mesajınızı yazın.   ║
║   Çıkmak için: çık / exit / quit        ║
╚══════════════════════════════════════════╝

👤 Adınız nedir? > 
```

### İsim Girişi

Adınızı yazın ve Enter'a basın. Agent sizi bu isimle tanıyacak ve hafızasına kaydedecektir:

```
👤 Adınız nedir? > Zeynep
✅ Merhaba Zeynep! Sohbete başlayalım.
```

> **Not:** İsminiz ilerleyen oturumlarda da hatırlanır. Her seferinde aynı ismi girmenizi öneririz.

### Mesaj Gönderme

Promptun ardından mesajınızı yazın ve Enter'a basın:

```
Zeynep > Bugün çok yoruldum, iş yerinde zor bir gün geçirdim.
🤖 Üzgünüm, zor bir gün geçirdiğini duyunca içim sıkışıyor. 
   Ne oldu, anlatmak ister misin?
```

### Yükleme Göstergesi

Agent yanıt hazırlarken bir dönen animasyon göreceksiniz:

```
Zeynep > Yazılım geliştirici olarak çalışıyorum.
  ⠋ 
```

---

## 2. Çıkış Komutları / Exit Commands

Sohbeti sonlandırmak için aşağıdaki komutlardan herhangi birini yazın:

| Komut | Dil |
|-------|-----|
| `çık` | Türkçe |
| `cik` | Türkçe (aksan yok) |
| `exit` | İngilizce |
| `quit` | İngilizce |
| `bye` | İngilizce |
| `q` | Kısaltma |

Ayrıca **Ctrl+C** (SIGINT) ile de güvenli şekilde çıkabilirsiniz.

Çıkış mesajı:

```
Zeynep > çık
👋 Güle güle Zeynep! Görüşmek üzere!
```

> Agent çıkıştan önce oturumu kaydeder ve bir özet oluşturur.

---

## 3. Hafıza Özellikleri / Memory Features

### Agent Ne Hatırlar?

Agent, konuşmalardan otomatik olarak şunları öğrenir ve hafızaya kadar:

| Kategori | Örnekler |
|----------|---------|
| **Kişisel Bilgiler** (`personal_fact`) | İsim, yaş, şehir, meslek |
| **Tercihler** (`preference`) | Favori yemek, müzik tarzı, hobiler |
| **Olaylar** (`event`) | Önemli günler, yaşanan deneyimler |
| **İlişkiler** (`relationship`) | Aile, arkadaşlar, iş arkadaşları |
| **Duygular** (`emotion`) | Sık hissedilen duygular, stres faktörleri |

Hafıza kategorileri için [`src/types/enums.ts`](../src/types/enums.ts) dosyasına bakın.

### Hafıza Nasıl Çalışır?

```
1. Siz mesaj gönderirsiniz
2. Agent yanıt verir
3. Arka planda (async):
   a. Claude mesajı analiz eder → öğrenilecek bilgileri çıkarır
   b. Benzer/çelişen bilgiler kontrol edilir
   c. Yeni bilgi AgentDB'ye kaydedilir
4. Sonraki mesajda ilgili hafızalar bağlama eklenir
```

### Hafıza Güncelleme

Bir bilgiyi düzelttiğinizde, agent eski bilgiyi geçersiz kılarak yeni bilgiyi kaydeder:

```
[İlk oturum]
Siz > İstanbul'da yaşıyorum.
Agent > İstanbul gerçekten harika bir şehir!

[Sonraki oturum]
Siz > Ankara'ya taşındım artık.
Agent > Ankara'ya hoş geldin! İstanbul'dan taşınmak büyük bir değişim.
        [Hafıza güncellendi: "İstanbul'da yaşıyor" → geçersiz, "Ankara'da yaşıyor" → yeni]
```

### Oturumlar Arası Hafıza

Her yeni oturumda agent, önceki oturumlardan öğrendiklerini hatırlar:

```
[Oturum 1]
Siz > Adım Can, TypeScript ile yazılım geliştiriyorum.

[Oturum 2 — farklı gün]
👤 Adınız nedir? > Can
✅ Merhaba Can! Sohbete başlayalım.

Can > Merhaba!
🤖 Merhaba Can! TypeScript projelerinde nasıl gidiyor?
    Geçen sefer konuştuğumuzdan bu yana ne değişti?
```

### Duygu Algılama

Agent, mesajlarınızdaki duygusal durumu tespit ederek yanıtlarını buna göre ayarlar:

| Tespit Edilen Duygu | Agent'ın Tepkisi |
|---------------------|-----------------|
| Mutlu / Heyecanlı | Enerjik, paylaşımcı |
| Üzgün / Endişeli | Empatik, destekleyici |
| Sinirli | Sakin, anlayışlı |
| Nötr | Doğal sohbet tonu |

---

## 4. Örnek Sohbet Akışları / Example Conversations

### 4.1 İlk Tanışma / First Meeting

```
👤 Adınız nedir? > Elif
✅ Merhaba Elif! Sohbete başlayalım.

Elif > Merhaba! Ben bir grafik tasarımcıyım.
🤖 Merhaba Elif! Grafik tasarım yaratıcı ve görsel açıdan zengin bir alan.
   Hangi tür projeler üzerinde çalışıyorsun genellikle?

Elif > Daha çok logo ve marka kimliği tasarlıyorum. Figma kullanıyorum.
🤖 Figma harika bir araç! Marka kimliği çalışmaları özellikle zorlu olabiliyor,
   çünkü müşterinin vizyonunu anlamak çok önemli. En son hangi projen üzerinde
   çalışıyorsun?
```

> 📝 **Hafıza kaydedildi:** meslek = grafik tasarımcı, araç = Figma, alan = logo/marka kimliği

---

### 4.2 Geri Dönen Kullanıcı / Returning User

```
👤 Adınız nedir? > Elif
✅ Merhaba Elif! Sohbete başlayalım.

Elif > Merhaba, nasılsın?
🤖 İyiyim, teşekkürler! Sen nasılsın Elif? Figma'daki projeler nasıl gidiyor?
   Son görüşmemizden beri yeni marka kimliği çalışmaların oldu mu?
```

---

### 4.3 Türkçe-İngilizce Karışık Kullanım

```
Mehmet > Ben bilgisayar mühendisiyim. I also speak English.
🤖 Great! Hem Türkçe hem İngilizce konuşabiliriz. Bilgisayar mühendisliğinde
   hangi alanda çalışıyorsun? What's your current focus — backend, frontend,
   or maybe ML?

Mehmet > Backend, mainly Go and Rust.
🤖 Impressive combo! Go ve Rust gerçekten güçlü seçimler backend için.
   Go'nun basitliği ve Rust'ın güvenlik garantileri birbirini tamamlıyor.
```

---

### 4.4 Duygusal Destek / Emotional Support

```
Ayşe > Çok stres altındayım, işte zor bir dönemden geçiyorum.
🤖 Seni duyuyorum Ayşe, iş stresi gerçekten bunaltıcı olabiliyor.
   Ne yaşandığını anlatmak ister misin? Bazen konuşmak hafifletiyor.

Ayşe > Terfi için başvurdum ama reddedildim.
🤖 Bu gerçekten hayal kırıklığı yaratıcı. Emek verdiğin bir şeyin
   sonuçlanmaması çok zorlu. Peki bu süreçten ne öğrendin, nasıl
   ilerlemeyi düşünüyorsun?
```

---

### 4.5 Çıkış / Exit

```
Barış > Çok güzel sohbet ettik, teşekkürler!
🤖 Ben de çok keyif aldım Barış! Her zaman buradayım, ne zaman
   sohbet etmek istersen beklerim.

Barış > exit
👋 Güle güle Barış! Görüşmek üzere!
```

---

## 5. İpuçları ve En İyi Pratikler / Tips & Best Practices

### ✅ Etkili Kullanım İçin

- **Aynı ismi kullanın:** Her oturumda aynı ismi girerek hafızanın doğru çalışmasını sağlayın
- **Detaylı konuşun:** Agent ne kadar fazla bağlam alırsa, o kadar iyi yanıtlar verir
- **Bilgileri paylaşın:** Mesleğinizi, ilgi alanlarınızı, tercihlerinizi doğal konuşma sırasında belirtin
- **Düzeltin:** Eski bilgiler değiştiğinde doğal olarak söyleyin — agent hafızayı günceller

### 💡 Önerilen Konuşma Açıcıları

```
"Bugün nasıl geçiyor?"
"Geçen hafta sana söylediğim projede ilerleme kaydettim."
"Sana bir şey sormak istiyorum..."
"Şu an biraz endişeliyim, seninle konuşmak istedim."
```

### ⚠️ Kaçınılması Gerekenler

- **Hassas veriler paylaşmayın:** Kredi kartı numarası, şifre, TC kimlik gibi bilgileri paylaşmayın
  - Agent bu tür verileri zaten hafızaya kaydetmez ([`src/utils/sanitizer.ts`](../src/utils/sanitizer.ts) filtresi)
- **Çok kısa mesajlar:** 10 karakterden kısa mesajlar hafıza çıkarımını tetiklemez
- **Çelişkili bilgiler:** Bilerek yanlış bilgi vermekten kaçının, hafızanın tutarlı kalması için

---

## 6. Sınırlamalar / Limitations

| Sınırlama | Detay |
|-----------|-------|
| **Bağlam penceresi** | LLM'e en son 50 mesaj gönderilir (`MAX_CONTEXT_MESSAGES`) |
| **Hafıza sayısı** | Yanıta en fazla 20 ilgili hafıza eklenir (`MAX_RELEVANT_MEMORIES`) |
| **Tek kullanıcı** | CLI modu tek kullanıcı içindir; eşzamanlı oturum desteklenmez |
| **Çevrimdışı mod** | DB bağlantısı kesilirse geçici hafızasızlık yaşanabilir |
| **Anlık güncelleme** | Hafıza çıkarımı asenkrondur; hemen aynı mesajda yansımayabilir |
| **Dil algılama** | Dil otomatik algılanmaz; kullandığınız dilde yanıt verir |
| **Medya desteği yok** | Yalnızca metin tabanlı konuşma; görüntü/dosya desteklenmez |

### Degrade (Düşürülmüş) Mod

AgentDB bağlantısı kesilirse:

```
⚠️  Şu an geçici bir teknik sorun yaşıyorum.
    Hafızama erişimde sorun var, ama seninle sohbet etmeye devam edebilirim.
    Bağlantı sağlandığında her şey normale döner.
```

Bu durumda:
- Sohbet devam eder (Claude yanıt vermeye devam eder)
- Yeni hafızalar geçici olarak kuyruklanır
- Bağlantı yeniden kurulduğunda kuyruktaki yazımlar tamamlanır

---

## İlgili Belgeler / Related Documentation

- 🛠️ **Kurulum:** [`docs/setup-guide.md`](setup-guide.md)
- 🏗️ **Mimari:** [`docs/architecture.md`](architecture.md) — hafıza sistemi detayları
- 🔧 **Katkı:** [`docs/contributing.md`](contributing.md)
