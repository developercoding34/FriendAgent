# 🔧 Katkı Rehberi / Contributing Guide

> **TR:** Arkadaş Agent'a katkıda bulunmak için geliştirici rehberi.  
> **EN:** Developer guide for contributing to Friend Agent.

---

## İçindekiler / Table of Contents

1. [Geliştirme Ortamı Kurulumu](#1-geliştirme-ortamı-kurulumu--dev-environment)
2. [Kod Stili Kuralları](#2-kod-stili-kuralları--code-style)
3. [Mimari Kararlar](#3-mimari-kararlar--architecture-decisions)
4. [Test Yazma Rehberi](#4-test-yazma-rehberi--testing-guide)
5. [PR Gönderme Süreci](#5-pr-gönderme-süreci--pr-process)
6. [Yeni Özellik Ekleme](#6-yeni-özellik-ekleme--adding-features)

---

## 1. Geliştirme Ortamı Kurulumu / Dev Environment

### Gereksinimler

- Node.js `>= 18.0.0`
- npm `>= 8.0.0`
- TypeScript `>= 5.0` (devDependency olarak dahil)

### Kurulum

```bash
git clone https://github.com/developercoding34/FriendAgent.git
cd FriendAgent
npm install
```

### `.env` Yapılandırması

```bash
cp .env.example .env
# .env dosyasını kendi API anahtarlarınızla doldurun
```

Test ve geliştirme için `LOG_LEVEL=debug` kullanmanız önerilir:

```env
LOG_LEVEL=debug
```

### Geliştirme İş Akışı

```bash
# Tip kontrolü ile izleme modunda derleme
npm run dev

# Başka terminalde testleri izle
npm run test:watch

# Manuel test için başlat
npm start
```

---

## 2. Kod Stili Kuralları / Code Style

### TypeScript Kuralları

- **Strict mode:** [`tsconfig.json`](../tsconfig.json) dosyasında `"strict": true` aktif
- **Explicit types:** Tüm fonksiyon parametre ve dönüş tipleri açıkça belirtilmeli
- **No `any`:** `any` tipi yasaktır; bilinmeyen tipler için `unknown` kullanın
- **JSDoc:** Tüm public fonksiyon ve sınıflar JSDoc ile belgelenmelidir

```typescript
/**
 * Kullanıcı mesajını doğrular.
 * @param input - Ham kullanıcı girdisi
 * @returns Temizlenmiş ve doğrulanmış mesaj
 * @throws {ValidationError} Girdi geçersizse
 */
export function validateUserMessage(input: string): string {
  // ...
}
```

### Dosya ve Modül Kuralları

- Her dosya **500 satırın altında** olmalı
- Her modülün **tek bir sorumluluğu** olmalı (Single Responsibility)
- Barrel export için `index.ts` kullanın
- Dosya adları: `kebab-case.ts` (örn. `memory-service.ts`)
- Sınıf adları: `PascalCase` (örn. `FriendAgent`)
- Fonksiyon ve değişken adları: `camelCase`
- Sabitler: `UPPER_SNAKE_CASE`

### İmport Kuralları

```typescript
// ✅ Doğru — .js uzantısıyla (ESM)
import { loadConfig } from "./config.js";
import { FriendAgent } from "./agent/index.js";

// ❌ Yanlış — uzantısız
import { loadConfig } from "./config";
```

> **Neden `.js`?** Proje ESM (`"type": "module"`) kullandığından, TypeScript ESM çıktısında uzantı gereklidir.

### Hata Yönetimi

Tüm hatalar [`src/utils/errors.ts`](../src/utils/errors.ts) dosyasındaki hiyerarşiden türetilmelidir:

```typescript
// ✅ Doğru
throw new ValidationError("Message too long", "content");

// ❌ Yanlış
throw new Error("Message too long");
```

### Loglama

`console.log` yerine [`src/utils/logger.ts`](../src/utils/logger.ts) kullanın:

```typescript
import { info, warn, error } from "./utils/logger.js";

info("Session started", { userId, sessionId });
warn("Memory extraction failed", { reason });
error("Database error", err);
```

### Güvenlik Kuralları

- **API anahtarları asla kodda bulunmaz** — yalnızca `process.env`
- SQL sorgularında **daima parametre binding** kullanın — string birleştirme yasak
- Hafızaya kaydetmeden önce [`src/utils/sanitizer.ts`](../src/utils/sanitizer.ts) filtresini çalıştırın
- Kullanıcı girdisini [`src/utils/validators.ts`](../src/utils/validators.ts) ile doğrulayın

---

## 3. Mimari Kararlar / Architecture Decisions

### Katman Kuralları

Bağımlılıklar **yalnızca aşağıya akar**:

```
Entry Point (index.ts)
    ↓
Agent Layer
    ↓
Service Layer
    ↓
Repository Layer ← → Client Layer
    ↓
Foundation (types/, utils/)
```

| Kural | Açıklama |
|-------|----------|
| Döngüsel bağımlılık yok | Tüm bağımlılıklar tek yönlü (DAG) |
| Types leaf'tir | `src/types/*` hiçbir proje modülünü import etmez |
| Utils leaf'tir | `src/utils/*` yalnızca `src/types/*` import eder |
| DB injection | Repository'ler `db` bağlantısını parametre olarak alır, import etmez |
| Servisler direkt DB kullanmaz | Yalnızca repository metodları çağrılır |

### Repository Pattern

Tüm veritabanı işlemleri repository sınıfları üzerinden yapılır:

```typescript
// ✅ Doğru — Repository üzerinden
const memories = await memoryRepository.findRelevant(db, userId, input);

// ❌ Yanlış — Direkt SQL
const memories = await db.execute({ sql: "SELECT * FROM memories..." });
```

### Asenkron Hafıza İşleme

Hafıza çıkarımı ve duygu algılama **bloklamayan (non-blocking)** işlemlerdir:

```typescript
// ✅ Doğru — void ile fire-and-forget
void memoryService.extractAndSave(userId, userMsg, agentReply);

// ❌ Yanlış — await ile kullanıcıyı beklettirmek
await memoryService.extractAndSave(userId, userMsg, agentReply);
```

### Bağımlılık Enjeksiyonu

İstemci ve bağlantı nesneleri constructor üzerinden enjekte edilir:

```typescript
// src/agent/agent.ts
export class FriendAgent {
  constructor(
    private readonly claude: ClaudeClient,
    private readonly agentDb: AgentDbClient,
    private readonly config: AgentConfig
  ) {}
}
```

---

## 4. Test Yazma Rehberi / Testing Guide

### Test Framework

[Vitest](https://vitest.dev) kullanılmaktadır. Testler [`tests/`](../tests/) klasöründe bulunur.

### Test Çalıştırma

```bash
# Tüm testler
npm test

# İzleme modunda
npm run test:watch

# Kapsam raporu
npm run test:coverage

# Belirli dosya
npx vitest run tests/utils/validators.test.ts
```

### Test Yapısı

Dosya düzeni `src/` ile eşleşmelidir:

```
tests/
├── config.test.ts                        ← src/config.ts
├── agent/
│   └── agent.test.ts                     ← src/agent/agent.ts
├── services/
│   ├── conversation-service.test.ts
│   └── memory-service.test.ts
└── utils/
    ├── validators.test.ts
    ├── sanitizer.test.ts
    ├── mappers.test.ts
    └── retry.test.ts
```

### Test Yazma Kuralları

**Her test dosyası şu yapıyı izlemelidir:**

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import { functionUnderTest } from "../../src/module.js";

describe("ModuleName", () => {
  describe("functionName()", () => {
    it("should do X when given Y", () => {
      // Arrange
      const input = "test-input";

      // Act
      const result = functionUnderTest(input);

      // Assert
      expect(result).toBe("expected-output");
    });

    it("should throw ValidationError for invalid input", () => {
      expect(() => functionUnderTest("")).toThrow(ValidationError);
    });
  });
});
```

### Mock Kullanımı

Dış bağımlılıklar (Claude, AgentDB) mock'lanmalıdır:

```typescript
import { vi } from "vitest";

// Claude istemcisi mock
const mockClaude = {
  sendMessage: vi.fn().mockResolvedValue("Mocked response"),
};

// AgentDB bağlantısı mock
const mockDb = {
  execute: vi.fn().mockResolvedValue({ rows: [] }),
};
```

### Kapsam Hedefleri

| Bileşen | Hedef Kapsam |
|---------|-------------|
| `src/utils/*` | %95+ |
| `src/services/*` | %85+ |
| `src/repositories/*` | %80+ |
| `src/agent/*` | %75+ |
| **Toplam** | **%85+** |

### TDD Yaklaşımı

Yeni özellikler için **önce test yazın**:

1. Başarısız test yaz (kırmızı)
2. Minimal kodu yaz (yeşil)
3. Refactor et (temiz)

```bash
# Test yaz, başarısız olduğunu gör
npx vitest run tests/services/my-feature.test.ts

# Kodu yaz
# ...

# Testin geçtiğini doğrula
npx vitest run tests/services/my-feature.test.ts
```

---

## 5. PR Gönderme Süreci / PR Process

### Branch Adlandırma

```
feature/add-vector-search
fix/memory-extraction-json-parse
docs/update-setup-guide
refactor/extract-prompt-builder
test/add-session-service-tests
```

### Commit Mesajları

[Conventional Commits](https://www.conventionalcommits.org) standardını izleyin:

```
feat: add emotional state history retrieval
fix: handle empty memory extraction response
docs: update environment variables table
test: add contradiction detection test cases
refactor: extract keyword scoring to separate function
chore: upgrade @anthropic-ai/sdk to v0.40.0
```

### PR Gönderme Öncesi Kontrol Listesi

```bash
# 1. Tip kontrolü
npm run typecheck

# 2. Testler
npm test

# 3. Derleme
npm run build

# 4. Manuel test (opsiyonel ama önerilir)
npm start
```

Her şey yeşil ise PR açabilirsiniz.

### PR Açıklama Şablonu

```markdown
## Değişiklik Özeti / Summary of Changes
Kısaca ne yaptığını açıkla.

## Motivasyon / Why
Neden bu değişiklik gerekli?

## Test Edildi Mi? / Testing
- [ ] Birim testler eklendi/güncellendi
- [ ] Tüm testler geçiyor (`npm test`)
- [ ] Manuel olarak test edildi

## Kırılma Değişiklikleri / Breaking Changes
Varsa belirt.
```

---

## 6. Yeni Özellik Ekleme / Adding Features

### Yeni Servis Ekleme

1. `src/services/my-service.ts` oluşturun
2. `src/services/index.ts` barrel export'una ekleyin
3. `tests/services/my-service.test.ts` oluşturun
4. Gerekirse [`docs/architecture.md`](architecture.md) güncelleyin

```typescript
// src/services/my-service.ts

import type { AgentConfig } from "../types/index.js";
import { info } from "../utils/logger.js";

/**
 * MyService — açıklama
 */
export async function myServiceFunction(
  config: AgentConfig,
  param: string
): Promise<string> {
  info("myServiceFunction called", { param });
  // Implementation...
  return result;
}
```

### Yeni Repository Metodu Ekleme

Repository metodları şu imzayı izlemelidir:

```typescript
// src/repositories/memory-repository.ts
export async function findByCategory(
  db: AgentDbConnection,
  userId: string,
  category: MemoryCategory
): Promise<Memory[]> {
  const result = await db.execute({
    sql: "SELECT * FROM memories WHERE user_id = ? AND category = ?",
    params: [userId, category],
  });
  return result.rows.map(mapRowToMemory);  // mappers.ts kullan
}
```

### Yeni Hata Türü Ekleme

[`src/utils/errors.ts`](../src/utils/errors.ts) dosyasına ekleyin:

```typescript
export class MyNewError extends AppError {
  constructor(
    message: string,
    public readonly context: string
  ) {
    super(message, "MY_NEW_ERROR");
  }
}
```

### Yeni Ortam Değişkeni Ekleme

1. [`src/types/config.ts`](../src/types/config.ts) içindeki `AgentConfig` arayüzüne ekleyin
2. [`src/config.ts`](../src/config.ts) içindeki `loadConfig()` fonksiyonuna ekleyin
3. [`.env.example`](../.env.example) dosyasına ekleyin
4. [`docs/setup-guide.md`](setup-guide.md) tablosunu güncelleyin
5. [`README.md`](../README.md) tablosunu güncelleyin

---

## İlgili Belgeler / Related Documentation

- 🏗️ **Mimari:** [`docs/architecture.md`](architecture.md) — katman detayları ve bağımlılık grafiği
- 📋 **Spesifikasyon:** [`docs/specification.md`](specification.md) — tam gereksinimler
- 🔒 **Güvenlik:** [`docs/security-report.md`](security-report.md) — güvenlik analizi
- 🛠️ **Kurulum:** [`docs/setup-guide.md`](setup-guide.md) — geliştirme ortamı kurulumu
