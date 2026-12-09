"use client";

/**
 * Sidebar card for article and category pages: today's date in the
 * Gregorian, Bangla and Hijri calendars, the weather where the reader is,
 * and a five-day forecast. Weather is kept for 30 minutes per tab so moving
 * between articles doesn't fetch it again.
 */
import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { formatDate, toBengaliNumber } from '@/lib/strapi';
import { getWeatherForecast, getWeatherInfo } from '@/services/weatherService';
import { resolveClientLocation } from '@/services/locationService';
import { localizeLocationLabel } from '@/lib/locationLocalization';
import './today-widget.css';

const icon = (name) => dynamic(() => import('weather-icons-react').then((m) => m[name]), { ssr: false });
const ICONS = {
  sunny: icon('WiDaySunny'),
  'partly-cloudy': icon('WiDayCloudy'),
  cloudy: icon('WiCloud'),
  rainy: icon('WiRain'),
  snowy: icon('WiSnow'),
  thunderstorm: icon('WiThunderstorm'),
  foggy: icon('WiFog'),
};
function WeatherIcon({ name, size }) {
  const Icon = ICONS[name] || ICONS['partly-cloudy'];
  return <Icon size={size} />;
}

const TEXT = {
  bn: {
    today: 'আজ',
    feels: 'অনুভূত',
    rain: 'বৃষ্টির সম্ভাবনা',
    city: 'ঢাকা, বাংলাদেশ',
    days: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি'],
    hijri: 'হিজরি',
  },
  en: {
    today: 'Today',
    feels: 'Feels like',
    rain: 'Chance of rain',
    city: 'Dhaka, Bangladesh',
    days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    hijri: 'AH',
  },
};

const CACHE_MS = 30 * 60 * 1000;

function hijriDate(date, locale) {
  try {
    const parts = new Intl.DateTimeFormat(
      locale === 'en' ? 'en-u-ca-islamic-civil' : 'bn-BD-u-ca-islamic-civil',
      { day: 'numeric', month: 'long', year: 'numeric' },
    ).formatToParts(date);
    const get = (type) => parts.find((p) => p.type === type)?.value || '';
    return `${get('day')} ${get('month')} ${get('year')} ${TEXT[locale].hijri}`;
  } catch {
    return '';
  }
}

function useWeather(locale) {
  const [weather, setWeather] = useState(null);
  useEffect(() => {
    let alive = true;
    const key = `sp-weather:${locale}`;
    try {
      const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
      if (saved && Date.now() - saved.at < CACHE_MS) {
        setWeather(saved.data);
        return undefined;
      }
    } catch { /* ignore */ }

    (async () => {
      const place = await resolveClientLocation(locale).catch(() => null);
      const data = await getWeatherForecast(place?.lat ?? undefined, place?.lon ?? undefined, locale).catch(() => null);
      if (!alive || !data || data.currentTemp === null) return;
      const label = data.locationLabel || place?.fallbackLabel || '';
      const result = { ...data, locationLabel: label ? localizeLocationLabel(label, locale) : '' };
      setWeather(result);
      try { sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), data: result })); } catch { /* ignore */ }
    })();
    return () => { alive = false; };
  }, [locale]);
  return weather;
}

export default function TodayWidget({ locale = 'bn' }) {
  const lang = locale === 'en' ? 'en' : 'bn';
  const t = TEXT[lang];
  const num = (v) => (v === null || v === undefined || Number.isNaN(Number(v)) ? '--' : lang === 'bn' ? toBengaliNumber(Math.round(Number(v))) : Math.round(Number(v)));

  // The date is set after mount so the server copy of a cached page never shows an old day.
  const [now, setNow] = useState(null);
  useEffect(() => setNow(new Date()), []);
  const weather = useWeather(lang);

  let weekday = '';
  let dayNum = '';
  let monthYear = '';
  let bangla = '';
  if (now) {
    const full = formatDate(now.toISOString(), lang, lang === 'bn'); // bn: "বুধবার, ৯ ডিসেম্বর ২০২৬, ২৫ অগ্রহায়ণ ১৪৩৩"
    const parts = full.split(', ');
    weekday = parts[0] || '';
    if (lang === 'bn') {
      const [d, ...rest] = (parts[1] || '').split(' ');
      dayNum = d;
      monthYear = rest.join(' ');
      bangla = parts[2] ? `${parts[2]} বঙ্গাব্দ` : '';
    } else {
      dayNum = String(now.getDate());
      monthYear = now.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
  }

  const days = (weather?.daily || []).slice(0, 5);

  return (
    <section className={`sp-today sp-today--${lang}`} aria-label={lang === 'bn' ? 'আজকের দিন ও আবহাওয়া' : 'Today and weather'}>
      <div className="sp-today__date">
        <div className="sp-today__day" suppressHydrationWarning>{dayNum}</div>
        <div className="sp-today__date-text">
          <div className="sp-today__weekday">{weekday}</div>
          <div className="sp-today__month">{monthYear}</div>
        </div>
      </div>
      {now && (
        <ul className="sp-today__calendars">
          {bangla && <li><i className="fa-regular fa-calendar" aria-hidden="true" />{bangla}</li>}
          <li><i className="fa-solid fa-moon" aria-hidden="true" />{hijriDate(now, lang)}</li>
        </ul>
      )}

      <div className="sp-today__weather">
        <div className="sp-today__now">
          <span className="sp-today__icon"><WeatherIcon name={weather?.icon} size={52} /></span>
          <span className="sp-today__temp">{num(weather?.currentTemp)}<sup>°C</sup></span>
          <span className="sp-today__desc">
            <strong>{weather?.description || '—'}</strong>
            <span><i className="fa-solid fa-location-dot" aria-hidden="true" /> {weather?.locationLabel || t.city}</span>
          </span>
        </div>
        <div className="sp-today__facts">
          <span>{t.feels}: {num(weather?.apparentTemp)}°</span>
          <span>{t.rain}: {weather?.rainChance === null || weather?.rainChance === undefined ? '--' : `${num(weather.rainChance)}%`}</span>
        </div>
        {days.length > 0 && now && (
          <ol className="sp-today__forecast">
            {days.map((d, i) => {
              const date = new Date(now);
              date.setDate(now.getDate() + i);
              return (
                <li key={i}>
                  <span className="sp-today__fday">{i === 0 ? t.today : t.days[date.getDay()]}</span>
                  <WeatherIcon name={getWeatherInfo(d.weatherCode).icon} size={26} />
                  <span className="sp-today__fmax">{num(d.maxTemp)}°</span>
                </li>
              );
            })}
          </ol>
        )}
      </div>
    </section>
  );
}
