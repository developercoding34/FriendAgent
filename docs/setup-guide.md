# 🛠️ Kurulum Rehberi / Setup Guide

> **TR:** Arkadaş Agent'ı sıfırdan kurmak için adım adım rehber.  
> **EN:** Step-by-step guide to setting up Friend Agent from scratch.

---

## İçindekiler / Table of Contents

1. [Ön Gereksinimler](#1-ön-gereksinimler--prerequisites)
2. [Claude Kimlik Doğrulama](#2-claude-kimlik-doğrulama--claude-authentication)
3. [AgentDB API Key Alma](#3-agentdb-api-key-alma)
4. [Proje Kurulumu](#4-proje-kurulumu--project-setup)
5. [`.env` Dosyası Yapılandırması](#5-env-dosyası-yapılandırması)
6. [Derleme ve İlk Çalıştırma](#6-derleme-ve-i̇lk-çalıştırma--build--first-run)
7. [Kurulum Doğrulama](#7-kurulum-doğrulama--verification)
8. [Yaygın Sorunlar ve Çözümler](#8-yaygın-sorunlar-ve-çözümler--troubleshooting)

---

## 1. Ön Gereksinimler / Prerequisites

Başlamadan önce aşağıdaki araçların yüklü olduğundan emin olun:

| Araç | Minimum Versiyon | Kontrol Komutu |
|------|-----------------|----------------|
| [Node.js](https://nodejs.org) | `18.0.0` | `node --version` |
| npm | `8.0.0` | `npm --version` |
| Git | herhangi | `git --version` |

### Node.js Kurulumu

**Windows / macOS:**  
[nodejs.org](https://nodejs.org) adresinden LTS sürümünü indirin.

**Linux (Ubuntu/Debian):**

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
```

**macOS (Homebrew):**

```bash
brew install node
```

Kurulumu doğrulayın:

```bash
node --version   # v18.0.0 veya üzeri olmalı
npm --version    # 8.0.0 veya üzeri olmalı
```

---

## 2. Claude Kimlik Doğrulama / Claude Authentication

Arkadaş Agent, Claude AI modelini kullanmak için **Anthropic API Key** gerektirir.

---

### Anthropic API Key Alma

1. [console.anthropic.com](https://console.anthropic.com) adresine gidin
2. Hesap oluşturun veya giriş yapın
3. Sol menüden **"API Keys"** bölümüne gidin
4. **"Create Key"** butonuna tıklayın
5. Anahtara bir isim verin (örn. `friend-agent-dev`)
6. Oluşturulan anahtarı **güvenli bir yere kopyalayın** — bir daha gösterilmez!

```env
ANTHROPIC_API_KEY=sk-ant-api03-...
```

> ⚠️ **Faturalandırma:** Anthropic, kullanım başına ücret alır (token bazlı).
> [console.anthropic.com/billing](https://console.anthropic.com/billing) adresinden kullanımınızı takip edebilirsiniz.

---

> ⚠️ **Önemli:** API anahtarınızı asla Git deposuna, kaynak koduna veya herkese açık bir yere eklemeyin. Yalnızca `.env` dosyasında saklayın.

---

## 3. AgentDB API Key Alma

Kalıcı hafıza için AgentDB (cloud SQLite) kullanılır.

### Adımlar

1. [agentdb.dev](https://agentdb.dev) adresine gidin
2. Kayıt olun veya giriş yapın
3. Dashboard'dan **"New Project"** oluşturun
4. **API Key** ve **API URL** değerlerini kopyalayın

> **Not:** AgentDB, ücretsiz katman (free tier) sunmaktadır. Geliştirme ve test için yeterlidir.

---

## 4. Proje Kurulumu / Project Setup

### Depoyu Klonla

```bash
git clone https://github.com/developercoding34/FriendAgent.git
cd FriendAgent
```

### Bağımlılıkları Yükle

```bash
npm install
```

Bu komut şu paketleri yükler:

**Üretim bağımlılıkları:**

| Paket | Amaç |
|-------|------|
| `@anthropic-ai/sdk` | Claude API istemcisi |
| `@agentdb/sdk` | AgentDB veritabanı istemcisi |
| `dotenv` | `.env` dosyasından ortam değişkeni yükleme |

**Geliştirme bağımlılıkları:**

| Paket | Amaç |
|-------|------|
| `typescript` | TypeScript derleyicisi |
| `vitest` | Test framework |
| `@types/node` | Node.js tip tanımları |

---

## 5. `.env` Dosyası Yapılandırması

### Şablonu Kopyala

```bash
cp .env.example .env
```

### `.env` Dosyasını Düzenle

Favori metin editörünüzle `.env` dosyasını açın ve değerleri doldurun:

```env
# ───────────────────────────────────────────────────────
# Zorunlu — Anthropic API Key
# ───────────────────────────────────────────────────────
ANTHROPIC_API_KEY=sk-ant-api03-...        # console.anthropic.com'dan alın

# ───────────────────────────────────────────────────────
# Zorunlu — AgentDB
# ───────────────────────────────────────────────────────
AGENTDB_API_KEY=agdb_...                  # AgentDB'den aldığınız anahtar
AGENTDB_API_URL=https://api.agentdb.dev  # AgentDB API endpoint'i

# ───────────────────────────────────────────────────────
# İsteğe Bağlı — Veritabanı Ayarları
# ───────────────────────────────────────────────────────
DB_NAME=friend_agent_db

# ───────────────────────────────────────────────────────
# İsteğe Bağlı — Ayar Parametreleri
# ───────────────────────────────────────────────────────
MAX_CONTEXT_MESSAGES=50
MAX_RELEVANT_MEMORIES=20
SESSION_TIMEOUT_MINUTES=30
LOG_LEVEL=info
```

> ⛔ **Asla gerçek `.env` dosyasını Git'e eklemeyin.** `.gitignore` dosyası zaten `.env`'yi dışarıda tutacak şekilde yapılandırılmıştır.

### Ortam Değişkenleri Referansı

| Değişken | Zorunlu | Varsayılan | Açıklama |
|----------|---------|------------|----------|
| `ANTHROPIC_API_KEY` | ✅ Evet | — | Claude API kimlik doğrulama anahtarı |
| `AGENTDB_API_KEY` | ✅ Evet | — | AgentDB kimlik doğrulama anahtarı |
| `AGENTDB_API_URL` | ✅ Evet | — | AgentDB API endpoint URL'i |
| `DB_NAME` | ❌ Hayır | `friend_agent_db` | Veritabanı adı |
| `MAX_CONTEXT_MESSAGES` | ❌ Hayır | `50` | LLM bağlam penceresindeki maks. mesaj |
| `MAX_RELEVANT_MEMORIES` | ❌ Hayır | `20` | Yanıta dahil edilecek maks. hafıza sayısı |
| `SESSION_TIMEOUT_MINUTES` | ❌ Hayır | `30` | Oturum zaman aşımı (dakika) |
| `LOG_LEVEL` | ❌ Hayır | `info` | `debug` / `info` / `warn` / `error` |

Yapılandırma yükleyici için [`src/config.ts`](../src/config.ts) dosyasına bakın.

---

## 6. Derleme ve İlk Çalıştırma / Build & First Run

### TypeScript'i Derle

```bash
npm run build
```

Bu komut, [`tsconfig.json`](../tsconfig.json) ayarlarına göre `src/` klasörünü `dist/` klasörüne derler.

Başarılı derleme sonrasında `dist/` klasörü oluşacaktır:

```
dist/
├── index.js
├── config.js
├── agent/
├── clients/
├── services/
├── repositories/
├── types/
└── utils/
```

### İlk Kez Çalıştır

```bash
npm start
```

Beklenen çıktı:

```
╔══════════════════════════════════════════╗
║        🤖 Arkadaş Agent'a Hoş Geldiniz! ║
║   Sohbet etmek için mesajınızı yazın.   ║
║   Çıkmak için: çık / exit / quit        ║
╚══════════════════════════════════════════╝

👤 Adınız nedir? > 
```

---

## 7. Kurulum Doğrulama / Verification

### Testleri Çalıştır

Kurulumun doğru yapıldığını doğrulamak için:

```bash
npm test
```

Tüm 89 testin geçmesi beklenir. Örnek çıktı:

```
✓ tests/config.test.ts (7 tests)
✓ tests/utils/validators.test.ts (6 tests)
✓ tests/utils/sanitizer.test.ts (8 tests)
✓ tests/utils/mappers.test.ts (5 tests)
✓ tests/utils/retry.test.ts (6 tests)
✓ tests/services/memory-service.test.ts (12 tests)
✓ tests/services/conversation-service.test.ts (8 tests)
✓ tests/agent/agent.test.ts (10 tests)

Test Files  8 passed (8)
Tests      89 passed (89)
```

### Tip Kontrolü

```bash
npm run typecheck
```

Hiçbir hata çıkmamalıdır.

---

## 8. Yaygın Sorunlar ve Çözümler / Troubleshooting

### ❌ `ConfigError: Missing required environment variable: ANTHROPIC_API_KEY`

**Neden:** `.env` dosyası eksik veya `ANTHROPIC_API_KEY` tanımlanmamış.

**Çözüm:**

```bash
# .env dosyasının var olduğunu kontrol et
ls -la .env

# Değişkenin tanımlı olduğunu kontrol et
grep ANTHROPIC_API_KEY .env
```

---

### ❌ `Error: Cannot find module './dist/index.js'`

**Neden:** Proje henüz derlenmemiş.

**Çözüm:**

```bash
npm run build
npm start
```

---

### ❌ `AgentDB connection failed` veya `DatabaseConnectionError`

**Neden:** `AGENTDB_API_KEY` veya `AGENTDB_API_URL` hatalı/eksik, ya da ağ bağlantısı yok.

**Çözüm:**

1. `.env` dosyasındaki `AGENTDB_API_KEY` ve `AGENTDB_API_URL` değerlerini doğrulayın
2. İnternet bağlantınızı kontrol edin
3. [agentdb.dev](https://agentdb.dev) adresinin erişilebilir olduğunu doğrulayın
4. `LOG_LEVEL=debug` ayarlayarak daha fazla bilgi alın

---

### ❌ `npm install` Hataları

**Neden:** Node.js sürümü eski veya ağ sorunları.

**Çözüm:**

```bash
# Node.js sürümünü kontrol et
node --version   # en az v18.0.0 olmalı

# npm önbelleğini temizle
npm cache clean --force
npm install
```

---

### ❌ TypeScript Derleme Hataları

**Neden:** Eksik bağımlılıklar veya `tsconfig.json` uyumsuzluğu.

**Çözüm:**

```bash
# Bağımlılıkları yeniden yükle
rm -rf node_modules
npm install

# Tekrar dene
npm run build
```

---

### ❌ Testler Başarısız

**Neden:** Ortam değişkenleri eksik veya yanlış.

**Çözüm:**

```bash
# Test ortamı değişkenlerini kontrol et
cat .env

# Belirli bir test dosyasını çalıştır
npx vitest run tests/config.test.ts
```

---

## Sonraki Adımlar / Next Steps

Kurulum tamamlandıktan sonra:

- 💬 **Kullanım:** [`docs/usage-guide.md`](usage-guide.md) — sohbet örüntüleri ve ipuçları
- 🔧 **Katkı:** [`docs/contributing.md`](contributing.md) — geliştirme ortamı kurulumu
- 🏗️ **Mimari:** [`docs/architecture.md`](architecture.md) — sistem tasarımı detayları
