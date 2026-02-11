/**
 * Perhitungan real-time untuk form Nilai (Siakad).
 * Mengisi otomatis nilaiAkhir, grade, dan bobot saat nilaiTugas, nilaiUts, nilaiUas diisi.
 * Memakai Form API (useForm + onChange) agar state form ter-update dan kolom ikut berubah.
 */

import React, { useEffect, useRef, useState } from 'react';
import { useForm } from '@strapi/strapi/admin';

const BOBOT: Record<string, number> = {
  A: 4.0, A_MINUS: 3.7, B_PLUS: 3.3, B: 3.0, B_MINUS: 2.7,
  C_PLUS: 2.3, C: 2.0, C_MINUS: 1.7, D: 1.0, E: 0,
};

function nilaiToGrade(n: number): string {
  if (n >= 85) return 'A';
  if (n >= 80) return 'A_MINUS';
  if (n >= 75) return 'B_PLUS';
  if (n >= 70) return 'B';
  if (n >= 65) return 'B_MINUS';
  if (n >= 60) return 'C_PLUS';
  if (n >= 55) return 'C';
  if (n >= 50) return 'C_MINUS';
  if (n >= 40) return 'D';
  return 'E';
}

function hitungNilaiAkhir(tugas: number, uts: number, uas: number): number {
  return Math.round((tugas * 0.3 + uts * 0.3 + uas * 0.4) * 100) / 100;
}

function setNativeInputValue(el: HTMLInputElement | HTMLSelectElement, value: string | number) {
  const val = String(value);
  try {
    if (el.tagName === 'SELECT') {
      const sel = el as HTMLSelectElement;
      const opt = Array.from(sel.options).find((o) => o.value === val);
      if (opt) {
        const nativeSetter = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value')?.set;
        if (nativeSetter) {
          nativeSetter.call(sel, val);
        } else {
          sel.value = val;
        }
        sel.dispatchEvent(new Event('change', { bubbles: true }));
        sel.dispatchEvent(new Event('input', { bubbles: true }));
      }
    } else {
      const input = el as HTMLInputElement;
      const nativeSetter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      if (nativeSetter) {
        nativeSetter.call(input, val);
      } else {
        input.value = val;
      }
      // Trigger React (Strapi Design System NumberInput listens to input)
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  } catch (_) {
    (el as HTMLInputElement).value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}

/** Root untuk form edit (prioritas: area main content agar tidak ambil input dari sidebar) */
function getFormRoot(): Element {
  const main = document.querySelector('[role="main"]') ?? document.querySelector('main');
  if (main) return main;
  const withForm = document.querySelector('[data-strapi-edit-view="form"]') ?? document.querySelector('form');
  if (withForm) return withForm;
  return document.body;
}

/** Cari input dari label (fallback bila name/id tidak ketemu) */
function findInputByLabel(root: Element, labelSubstring: string): HTMLInputElement | null {
  const labels = Array.from(root.querySelectorAll('label, [class*="label"]'));
  const label = labels.find((el) => el.textContent?.toLowerCase().includes(labelSubstring.toLowerCase()));
  if (!label) return null;
  const forId = label.getAttribute('for');
  if (forId) {
    const input = root.querySelector<HTMLInputElement>(`#${forId.replace(/^([^a-zA-Z])/, '\\$1')}`);
    if (input) return input;
  }
  const parent = label.closest('div');
  const input = parent?.querySelector<HTMLInputElement>('input');
  return input ?? null;
}

/** Cari input form Nilai by name (grade sekarang text, nilaiAkhir/grade/bobot non-editable). */
function findNilaiFormInputs(doc: Document | Element = document): {
  inpTugas: HTMLInputElement | null;
  inpUts: HTMLInputElement | null;
  inpUas: HTMLInputElement | null;
  inpAkhir: HTMLInputElement | null;
  inpGrade: HTMLInputElement | null;
  inpBobot: HTMLInputElement | null;
} {
  return {
    inpTugas: doc.querySelector<HTMLInputElement>('input[name="nilaiTugas"]'),
    inpUts: doc.querySelector<HTMLInputElement>('input[name="nilaiUts"]'),
    inpUas: doc.querySelector<HTMLInputElement>('input[name="nilaiUas"]'),
    inpAkhir: doc.querySelector<HTMLInputElement>('input[name="nilaiAkhir"]'),
    inpGrade: doc.querySelector<HTMLInputElement>('input[name="grade"]'),
    inpBobot: doc.querySelector<HTMLInputElement>('input[name="bobot"]'),
  };
}

/** Cari semua input number/decimal di halaman. Strapi Design System pakai type="text" + inputMode="decimal". */
function findNilaiInputs(root: Document | Element): {
  numberInputs: HTMLInputElement[];
  selects: HTMLSelectElement[];
} {
  // Prioritas: input dengan name field nilai (sesuai DOM Strapi CM)
  const byName = [
    root.querySelector<HTMLInputElement>('input[name="nilaiTugas"]') ?? root.querySelector<HTMLInputElement>('input[name*="nilaiTugas"]'),
    root.querySelector<HTMLInputElement>('input[name="nilaiUts"]') ?? root.querySelector<HTMLInputElement>('input[name*="nilaiUts"]'),
    root.querySelector<HTMLInputElement>('input[name="nilaiUas"]') ?? root.querySelector<HTMLInputElement>('input[name*="nilaiUas"]'),
    root.querySelector<HTMLInputElement>('input[name="nilaiAkhir"]') ?? root.querySelector<HTMLInputElement>('input[name*="nilaiAkhir"]'),
    root.querySelector<HTMLInputElement>('input[name="bobot"]') ?? root.querySelector<HTMLInputElement>('input[name*="bobot"]'),
  ].filter((i): i is HTMLInputElement => i != null);

  const sel = 'input[type="number"], input[inputmode="decimal"], input[inputMode="decimal"], input[type="text"][inputmode="decimal"], input[type="text"][inputMode="decimal"]';
  let numberInputs = Array.from(root.querySelectorAll<HTMLInputElement>(sel));
  if (byName.length >= 3) numberInputs = byName;
  else if (numberInputs.length < 3) {
    const allDecimals = Array.from(root.querySelectorAll<HTMLInputElement>('input[type="text"]')).filter(
      (i) => i.getAttribute('inputmode') === 'decimal' || (i as HTMLInputElement).inputMode === 'decimal'
    );
    if (allDecimals.length >= 3) numberInputs = allDecimals;
  }
  const selects = Array.from(root.querySelectorAll<HTMLSelectElement>('select'));
  return { numberInputs, selects };
}

/** Ambil nilai tugas, uts, uas dari array input (by name, label, atau urutan schema) */
function getNilaiFromInputs(root: Document | Element, numberInputs: HTMLInputElement[], selects: HTMLSelectElement[]) {
  const byName = (name: string) =>
    numberInputs.find((i) => i.name?.includes(name) || i.id?.includes(name) || (i.getAttribute('aria-label') ?? '').toLowerCase().includes(name.toLowerCase()));
  const byLabel = (text: string) => findInputByLabel(root as Element, text);
  // Urutan: byName → byLabel → urutan DOM (Strapi CM sering tidak set name di input)
  const inpTugas = byName('nilaiTugas') ?? byName('tugas') ?? byLabel('nilaiTugas') ?? byLabel('nilai tugas') ?? byLabel('tugas') ?? numberInputs[0];
  const inpUts = byName('nilaiUts') ?? byName('uts') ?? byLabel('nilaiUts') ?? byLabel('nilai uts') ?? byLabel('uts') ?? numberInputs[1];
  const inpUas = byName('nilaiUas') ?? byName('uas') ?? byLabel('nilaiUas') ?? byLabel('nilai uas') ?? byLabel('uas') ?? numberInputs[2];
  const inpAkhir = byName('nilaiAkhir') ?? byName('akhir') ?? byLabel('nilaiAkhir') ?? byLabel('nilai akhir') ?? byLabel('akhir') ?? numberInputs[3];
  const inpBobot = byName('bobot') ?? byLabel('bobot') ?? numberInputs[5] ?? numberInputs[4];
  const gradeField = (root as Element).querySelector<HTMLInputElement>('input[name="grade"]');
  return { inpTugas, inpUts, inpUas, inpAkhir, inpBobot, gradeField };
}

/**
 * Sync nilaiAkhir, grade, bobot via Form API (onChange) saat nilaiTugas, nilaiUts, nilaiUas berubah.
 * Panel di-render di dalam Form CM, jadi useForm tersedia.
 */
function useNilaiRealtimeSync(model: string) {
  const form = useForm('NilaiRealtimePanel', (state) => ({
    onChange: state.onChange,
    values: state.values as Record<string, unknown> | undefined,
  }));

  useEffect(() => {
    if (model !== 'plugin::siakad.nilai' || !form.values) return;

    const v = form.values;
    const tugas = Number(v.nilaiTugas ?? 0) || 0;
    const uts = Number(v.nilaiUts ?? 0) || 0;
    const uas = Number(v.nilaiUas ?? 0) || 0;
    const akhir = hitungNilaiAkhir(tugas, uts, uas);
    const grade = nilaiToGrade(akhir);
    const bobot = BOBOT[grade] ?? 0;

    form.onChange('nilaiAkhir', akhir);
    form.onChange('grade', grade);
    form.onChange('bobot', bobot);
  }, [model, form.values?.nilaiTugas, form.values?.nilaiUts, form.values?.nilaiUas, form.onChange]);
}

/** Polling untuk update preview (tidak bergantung pada event form) */
function usePreviewPolling(model: string, setPreview: (p: { akhir: number; grade: string; bobot: number }) => void) {
  useEffect(() => {
    if (model !== 'plugin::siakad.nilai') return;
    let intervalId: ReturnType<typeof setInterval> | null = null;
    const start = setTimeout(() => {
      intervalId = setInterval(() => {
        const { inpTugas, inpUts, inpUas } = findNilaiFormInputs(document);
        if (!inpTugas || !inpUts || !inpUas) return;
        const t = parseFloat(inpTugas.value?.trim() ?? '') || 0;
        const u = parseFloat(inpUts.value?.trim() ?? '') || 0;
        const a = parseFloat(inpUas.value?.trim() ?? '') || 0;
        const akhir = hitungNilaiAkhir(t, u, a);
        setPreview({ akhir, grade: nilaiToGrade(akhir), bobot: BOBOT[nilaiToGrade(akhir)] ?? 0 });
      }, 300);
    }, 400);
    return () => {
      clearTimeout(start);
      if (intervalId) clearInterval(intervalId);
    };
  }, [model]);
}

export function NilaiRealtimePanel(props: { model: string }) {
  const [preview, setPreview] = useState({ akhir: 0, grade: '', bobot: 0 });
  useNilaiRealtimeSync(props.model);
  usePreviewPolling(props.model, setPreview);

  if (props.model !== 'plugin::siakad.nilai') return null;

  return (
    <div style={{ padding: '8px 0', fontSize: '13px' }}>
      <div style={{ fontWeight: 600, marginBottom: 6 }}>Perhitungan nilai (realtime)</div>
      <div style={{ color: '#666' }}>
        Nilai Akhir: <strong>{preview.akhir}</strong> · Grade: <strong>{preview.grade || '-'}</strong> · Bobot: <strong>{preview.bobot}</strong>
      </div>
      <div style={{ marginTop: 8, fontSize: 11, color: '#888' }}>
        <div style={{ marginBottom: 4 }}><strong>Nilai Akhir:</strong> 30% Tugas + 30% UTS + 40% UAS</div>
        <div style={{ marginBottom: 4 }}>
          <strong>Grade</strong> (dari Nilai Akhir): A (≥85), A− (≥80), B+ (≥75), B (≥70), B− (≥65), C+ (≥60), C (≥55), C− (≥50), D (≥40), E (&lt;40)
        </div>
        <div>
          <strong>Bobot:</strong> A=4.0, A−=3.7, B+=3.3, B=3.0, B−=2.7, C+=2.3, C=2.0, C−=1.7, D=1.0, E=0
        </div>
      </div>
    </div>
  );
}
