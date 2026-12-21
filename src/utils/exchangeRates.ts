import {
  CurrencyCode,
  ExchangeRateOfficialBaseline,
  ExchangeRateState,
} from '../types/audit';

export const DEFAULT_OFFICIAL_BASELINE: ExchangeRateOfficialBaseline = {
  usdToKzt: 463.02,
  usdToRub: 83.45,
  rubToKzt: 5.58,
  updatedAt: 'Базовый кэш (21.12.2026)',
  cbrSourceLabel: 'ЦБ РФ (резервный кэш)',
  nbkSourceLabel: 'Нацбанк РК (резервный кэш)',
};

export function createDefaultExchangeRateState(): ExchangeRateState {
  return {
    ...DEFAULT_OFFICIAL_BASELINE,
    status: 'cached',
    officialBaseline: { ...DEFAULT_OFFICIAL_BASELINE },
  };
}

export function exchangeStateToCustomRates(
  rates: ExchangeRateState
): Partial<Record<CurrencyCode, number>> {
  const safeUsdToKzt = rates.usdToKzt > 0 ? rates.usdToKzt : 463.02;
  const safeRubToKzt = rates.rubToKzt > 0 ? rates.rubToKzt : 5.58;
  return {
    KZT: 1,
    USD: 1 / safeUsdToKzt,
    RUB: 1 / safeRubToKzt,
  };
}

export function formatRateDisplayNote(
  currency: CurrencyCode,
  rates: ExchangeRateState
): string {
  const statusTag =
    rates.status === 'manual'
      ? 'курс задан вручную'
      : rates.status === 'synced'
      ? `официальный курс (${rates.updatedAt})`
      : `из кэша (${rates.updatedAt})`;

  const usdKzt = rates.usdToKzt.toFixed(2).replace('.', ',');
  const usdRub = rates.usdToRub.toFixed(2).replace('.', ',');
  const rubKzt = rates.rubToKzt.toFixed(2).replace('.', ',');

  if (currency === 'USD') {
    return `USD ($) · 1 USD = ${usdKzt} ₸ · ${statusTag}`;
  }
  if (currency === 'RUB') {
    return `RUB (₽) · 1 RUB = ${rubKzt} ₸ (1 USD = ${usdRub} ₽) · ${statusTag}`;
  }
  return `KZT (₸) · 1 USD = ${usdKzt} ₸ · 1 RUB = ${rubKzt} ₸ · ${statusTag}`;
}

async function fetchWithTimeout(
  url: string,
  timeoutMs = 4500
): Promise<Response> {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

interface CbrDailyJson {
  Date?: string;
  Valute?: {
    USD?: { Value: number; Nominal: number };
    KZT?: { Value: number; Nominal: number };
  };
}

function parseNbkXmlRates(
  xmlText: string
): { usdToKzt?: number; rubToKzt?: number; pubDate?: string } | null {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(xmlText, 'application/xml');
    const items = Array.from(doc.querySelectorAll('item'));
    let usdToKzt: number | undefined;
    let rubToKzt: number | undefined;
    let pubDate: string | undefined;

    for (const item of items) {
      const title = item.querySelector('title')?.textContent?.trim();
      const desc = item.querySelector('description')?.textContent?.trim();
      const quantStr = item.querySelector('quant')?.textContent?.trim() || '1';
      const itemDate = item.querySelector('pubDate')?.textContent?.trim();
      const val = desc ? parseFloat(desc.replace(',', '.')) : NaN;
      const quant = parseFloat(quantStr.replace(',', '.')) || 1;
      if (!Number.isFinite(val) || val <= 0) continue;

      if (title === 'USD') {
        usdToKzt = val / quant;
        if (itemDate) pubDate = itemDate;
      } else if (title === 'RUB') {
        rubToKzt = val / quant;
        if (itemDate && !pubDate) pubDate = itemDate;
      }
    }

    if (usdToKzt || rubToKzt) {
      return { usdToKzt, rubToKzt, pubDate };
    }
    return null;
  } catch {
    return null;
  }
}

export interface OfficialFetchResult {
  baseline: ExchangeRateOfficialBaseline;
  syncedLive: boolean;
}

export async function fetchOfficialExchangeRates(
  previousBaseline: ExchangeRateOfficialBaseline
): Promise<OfficialFetchResult> {
  let usdToRub = previousBaseline.usdToRub;
  let usdToKzt = previousBaseline.usdToKzt;
  let rubToKzt = previousBaseline.rubToKzt;
  let cbrSourceLabel = previousBaseline.cbrSourceLabel;
  let nbkSourceLabel = previousBaseline.nbkSourceLabel;

  let cbrOk = false;
  let nbkOk = false;

  // 1. Fetch CBR RF (CORS-enabled official JSON)
  let cbrRubToKztCross: number | undefined;
  let cbrUsdToKztCross: number | undefined;
  try {
    const res = await fetchWithTimeout(
      'https://www.cbr-xml-daily.ru/daily_json.js',
      5000
    );
    if (res.ok) {
      const data = (await res.json()) as CbrDailyJson;
      const usd = data.Valute?.USD;
      const kzt = data.Valute?.KZT;
      if (usd && usd.Value > 0 && usd.Nominal > 0) {
        usdToRub = Math.round((usd.Value / usd.Nominal) * 100) / 100;
        cbrOk = true;
        cbrSourceLabel = 'ЦБ РФ (cbr-xml-daily.ru)';
      }
      if (kzt && kzt.Value > 0 && kzt.Nominal > 0 && usdToRub > 0) {
        const oneKztInRub = kzt.Value / kzt.Nominal;
        if (oneKztInRub > 0) {
          cbrRubToKztCross = Math.round((1 / oneKztInRub) * 100) / 100;
          cbrUsdToKztCross = Math.round(usdToRub * cbrRubToKztCross * 100) / 100;
        }
      }
    }
  } catch {
    // Keep fallback or try secondary API below
  }

  // 2. Try National Bank of Kazakhstan direct RSS XML
  try {
    const nbkRes = await fetchWithTimeout(
      'https://nationalbank.kz/rss/rates_all.xml',
      3500
    );
    if (nbkRes.ok) {
      const xml = await nbkRes.text();
      const parsed = parseNbkXmlRates(xml);
      if (parsed?.usdToKzt) {
        usdToKzt = Math.round(parsed.usdToKzt * 100) / 100;
        nbkOk = true;
      }
      if (parsed?.rubToKzt) {
        rubToKzt = Math.round(parsed.rubToKzt * 100) / 100;
        nbkOk = true;
      }
      if (nbkOk) {
        nbkSourceLabel = `Нацбанк РК (nationalbank.kz${
          parsed?.pubDate ? ` от ${parsed.pubDate}` : ''
        })`;
      }
    }
  } catch {
    // Browser CORS blocked nationalbank.kz directly — try safe CORS fallback
  }

  // 3. Fallback if NBK direct XML blocked by CORS: try public CDN currency-api, else CBR cross-rate
  if (!nbkOk) {
    try {
      const cdnRes = await fetchWithTimeout(
        'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json',
        4500
      );
      if (cdnRes.ok) {
        const cdnData = (await cdnRes.json()) as {
          date?: string;
          usd?: { kzt?: number; rub?: number };
        };
        if (cdnData.usd?.kzt && cdnData.usd.kzt > 0) {
          usdToKzt = Math.round(cdnData.usd.kzt * 100) / 100;
          if (!cbrOk && cdnData.usd.rub && cdnData.usd.rub > 0) {
            usdToRub = Math.round(cdnData.usd.rub * 100) / 100;
            cbrOk = true;
            cbrSourceLabel = 'Резервный источник (currency-api)';
          }
          if (usdToRub > 0) {
            rubToKzt = Math.round((usdToKzt / usdToRub) * 100) / 100;
          }
          nbkOk = true;
          nbkSourceLabel = cbrRubToKztCross
            ? 'Кросс-курс (ЦБ РФ / открытые рынки, т.к. XML Нацбанка РК ограничен CORS)'
            : 'Открытый фид (CORS-fallback для НБ РК)';
        }
      }
    } catch {
      // Ignore and use CBR cross-rate if CBR succeeded
    }
  }

  if (!nbkOk && cbrOk && cbrUsdToKztCross && cbrRubToKztCross) {
    usdToKzt = cbrUsdToKztCross;
    rubToKzt = cbrRubToKztCross;
    nbkOk = true;
    nbkSourceLabel = 'Кросс-курс ЦБ РФ (100 KZT → RUB)';
  }

  if (cbrOk || nbkOk) {
    const nowLabel = new Date().toLocaleString('ru-RU', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    return {
      syncedLive: true,
      baseline: {
        usdToKzt,
        usdToRub,
        rubToKzt,
        updatedAt: nowLabel,
        cbrSourceLabel,
        nbkSourceLabel,
      },
    };
  }

  return {
    syncedLive: false,
    baseline: previousBaseline,
  };
}
