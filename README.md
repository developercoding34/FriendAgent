# 🤖 Arkadaş Agent — Persistent Memory Friend Agent

> **TR:** Claude AI destekli, kalıcı hafızalı Türkçe/İngilizce arkadaş chatbot.  
> **EN:** A Claude AI-powered CLI companion with long-term memory, supporting Turkish and English.

[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D18-green)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue)](https://www.typescriptlang.org)
[![License](https://img.shields.io/badge/License-MIT-yellow)](LICENSE)

---

## ✨ Özellikler / Features

- 🧠 **Kalıcı Hafıza** — AgentDB (cloud SQLite) ile konuşmalar arası hafıza
- 💬 **Doğal Sohbet** — Claude Sonnet ile sıcak, empatik yanıtlar
- 🌍 **Çift Dil** — Türkçe ve İngilizce desteği
- 📖 **Otomatik Öğrenme** — Konuşmadan gerçekleri, tercihleri ve olayları çıkarır
- 💭 **Duygu Algılama** — Kullanıcının duygusal durumuna uyum sağlar
- 🔒 **Güvenli** — Hassas veri filtresi; API anahtarları asla kodda bulunmaz
- ⚡ **Dayanıklı** — DB bağlantısı kesilse bile sohbet devam eder (degraded mode)
- 🧪 **Test Edilmiş** — Vitest ile 89 test senaryosu

---

## 🚀 Hızlı Başlangıç / Quick Start

### 1. Depoyu klonla / Clone the repo

```bash
git clone https://github.com/developercoding34/FriendAgent.git
cd FriendAgent
```

### 2. Bağımlılıkları yükle / Install dependencies

```bash
npm install
```

### 3. Ortam değişkenlerini yapılandır / Configure environment

```bash
cp .env.example .env
# .env dosyasını düzenle / edit .env with your API keys
```

### 4. Derle / Build

```bash
npm run build
```

### 5. Başlat / Start

```bash
npm start
```

---

## 🖥️ CLI Demo

```
╔══════════════════════════════════════════╗
║        🤖 Arkadaş Agent'a Hoş Geldiniz! ║
║   Sohbet etmek için mesajınızı yazın.   ║
║   Çıkmak için: çık / exit / quit        ║
╚══════════════════════════════════════════╝

👤 Adınız nedir? > Ahmet
✅ Merhaba Ahmet! Sohbete başlayalım.

Ahmet > Merhaba! Yazılım geliştirici olarak çalışıyorum.
🤖 Harika, merhaba Ahmet! Yazılım geliştirme gerçekten heyecan verici bir alan.
   Hangi teknolojilerle çalışıyorsun?

Ahmet > TypeScript ve Node.js kullanıyorum.
🤖 TypeScript harika bir seçim! Tip güvenliği projeleri çok daha yönetilebilir kılıyor.

Ahmet > exit
👋 Güle güle Ahmet! Görüşmek üzere!
```

> **Hafıza:** Bir sonraki oturumda agent, Ahmet'in yazılımcı olduğunu ve TypeScript kullandığını hatırlayacak.

---

## 🔑 Kimlik Doğrulama / Authentication

Anthropic API key gereklidir ([console.anthropic.com](https://console.anthropic.com)):

```env
ANTHROPIC_API_KEY=sk-ant-your-api-key-here
```

---

## ⚙️ Ortam Değişkenleri / Environment Variables

Tam referans için [`.env.example`](.env.example) dosyasına bakın.

| Değişken | Zorunlu | Varsayılan | Açıklama |
|----------|---------|------------|----------|
| `ANTHROPIC_API_KEY` | ✅ | — | Anthropic Claude API anahtarı |
| `AGENTDB_API_KEY` | ✅ | — | AgentDB kimlik doğrulama anahtarı |
| `AGENTDB_API_URL` | ✅ | — | AgentDB API endpoint URL'i |
| `DB_NAME` | ❌ | `friend_agent_db` | AgentDB veritabanı adı |
| `MAX_CONTEXT_MESSAGES` | ❌ | `50` | LLM bağlam penceresindeki maks. mesaj sayısı |
| `MAX_RELEVANT_MEMORIES` | ❌ | `20` | Bağlama dahil edilecek maks. hafıza sayısı |
| `SESSION_TIMEOUT_MINUTES` | ❌ | `30` | Hareketsizlik sonrası oturum kapatma (dk) |
| `LOG_LEVEL` | ❌ | `info` | Log seviyesi: `debug` / `info` / `warn` / `error` |

---

## 📁 Proje Yapısı / Project Structure

```
friend-agent/
├── src/
│   ├── index.ts                  # CLI giriş noktası / CLI entry point
│   ├── config.ts                 # Ortam değişkenleri yükleyici
│   ├── agent/
│   │   └── agent.ts              # FriendAgent ana sınıfı
│   ├── clients/
│   │   ├── claude-client.ts      # Claude SDK sarmalayıcısı
│   │   └── agentdb-client.ts     # AgentDB SDK sarmalayıcısı
│   ├── services/
│   │   ├── conversation-service.ts
│   │   ├── memory-service.ts
│   │   ├── session-service.ts
│   │   └── user-service.ts
│   ├── repositories/
│   │   ├── memory-repository.ts
│   │   ├── message-repository.ts
│   │   ├── session-repository.ts
│   │   ├── user-repository.ts
│   │   └── schema.ts             # DB şema DDL
│   ├── types/
│   │   ├── entities.ts           # User, Session, Memory, vb.
│   │   ├── enums.ts              # MemoryCategory, EmotionType, vb.
│   │   ├── dto.ts                # ConversationContext, ExtractedMemory
│   │   └── config.ts             # AgentConfig arayüzü
│   └── utils/
│       ├── errors.ts             # Hata hiyerarşisi
│       ├── logger.ts             # Yapılandırılmış loglama
│       ├── validators.ts         # Girdi doğrulama
│       ├── sanitizer.ts          # Hassas veri filtresi
│       ├── mappers.ts            # DB satırı → entity dönüşümü
│       └── retry.ts              # Üstel geri çekilme ile tekrar
├── tests/                        # Vitest test dosyaları
├── docs/                         # Teknik dokümantasyon
│   ├── architecture.md           # Sistem mimarisi
│   ├── specification.md          # Proje spesifikasyonu
│   ├── setup-guide.md            # Kurulum rehberi
│   ├── usage-guide.md            # Kullanım rehberi
│   └── contributing.md           # Katkı rehberi
├── .env.example                  # Ortam değişkeni şablonu
├── package.json
└── tsconfig.json
```

---

## 🛠️ Geliştirme Komutları / Dev Commands

| Komut | Açıklama |
|-------|----------|
| `npm run build` | TypeScript'i `dist/` klasörüne derler |
| `npm start` | Derlenmiş uygulamayı çalıştırır |
| `npm run dev` | İzleme modunda derler (`tsc --watch`) |
| `npm test` | Tüm testleri çalıştırır (Vitest) |
| `npm run test:watch` | Testleri izleme modunda çalıştırır |
| `npm run test:coverage` | Test kapsamı raporu üretir |
| `npm run typecheck` | Derleme yapmadan tip kontrolü yapar |

---

## 📚 Dokümantasyon / Documentation

| Döküman | İçerik |
|---------|--------|
| [`docs/setup-guide.md`](docs/setup-guide.md) | Adım adım kurulum rehberi |
| [`docs/usage-guide.md`](docs/usage-guide.md) | Kullanım örnekleri ve ipuçları |
| [`docs/contributing.md`](docs/contributing.md) | Geliştirici katkı rehberi |
| [`docs/architecture.md`](docs/architecture.md) | Sistem mimarisi ve katmanlar |
| [`docs/specification.md`](docs/specification.md) | Tam proje spesifikasyonu |

---

## 🏗️ Mimari Özeti / Architecture Summary

```
CLI (stdin/stdout)
    └── FriendAgent (orchestration)
            ├── ConversationService   ← main REPL loop
            ├── MemoryService         ← extract + retrieve memories
            ├── SessionService        ← session lifecycle
            └── UserService           ← user profile management
                    │
            ┌───────┴────────┐
            │                │
        AgentDB          Claude API
     (SQLite cloud)    (LLM responses)
```

Detaylı mimari için [`docs/architecture.md`](docs/architecture.md) dosyasına bakın.

---

## 🔐 Güvenlik / Security

- API anahtarları yalnızca `.env` dosyasında; asla kaynak koduna eklenmez
- Hafıza kaydetmeden önce hassas veri (kredi kartı, şifre, TC kimlik) filtresi uygulanır
- Tüm SQL sorguları parametreleştirilerek SQL enjeksiyonuna karşı korunur
- Kullanıcı girdileri [`src/utils/validators.ts`](src/utils/validators.ts) ile doğrulanır

Güvenlik raporu için [`docs/security-report.md`](docs/security-report.md) dosyasına bakın.

---

## 📄 Lisans / License

MIT — Ayrıntılar için [`LICENSE`](LICENSE) dosyasına bakın.
