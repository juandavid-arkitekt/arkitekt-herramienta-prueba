import React, { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { RefreshCw, Plus, Trash2, Truck, MapPin, DollarSign, ChevronRight, Upload, X, Check, Loader2 } from 'lucide-react';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';
import { supabase } from './supabaseClient';

const NAVY = '#1F3A5F';
const RED = '#C0392B';
const NAVY_LIGHT = '#2E4E7E';
const BG = '#F5F6F8';

const smallBtnStyle = {
  fontSize: 11.5,
  fontWeight: 600,
  padding: '6px 10px',
  borderRadius: 6,
  cursor: 'pointer',
};

function fmtCOP(n) {
  return (n || 0).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
}

function EditableCell({ value, onChange, type = 'text' }) {
  return (
    <input
      type={type}
      value={value ?? ''}
      onChange={(e) => onChange(type === 'number' ? Number(e.target.value) : e.target.value)}
      style={{
        width: '100%',
        border: 'none',
        background: 'transparent',
        fontSize: 13.5,
        color: NAVY,
        padding: '4px 2px',
        fontFamily: 'inherit',
        outline: 'none',
      }}
      onFocus={(e) => (e.target.style.background = '#EEF2F7')}
      onBlur={(e) => (e.target.style.background = 'transparent')}
    />
  );
}

/**
 * DatasetCard: tabla editable respaldada 1:1 por una tabla de Supabase.
 * table: nombre de la tabla en Supabase (ej. "plantas")
 * columns: [{ key, label, type }]  -- key debe coincidir con el nombre de columna en Supabase
 * newRowDefaults: valores default al agregar fila manual
 */
function DatasetCard({ icon: Icon, title, subtitle, table, columns, rows, setRows, newRowDefaults, onRefetch }) {
  const [flash, setFlash] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [importMsg, setImportMsg] = useState(null);
  const [savingId, setSavingId] = useState(null);
  const fileInputRef = useRef(null);
  const debounceRef = useRef({});

  const handleRefresh = async () => {
    setFlash(true);
    await onRefetch();
    setTimeout(() => setFlash(false), 500);
  };

  // Edición de celda: actualiza estado local al instante (UI fluida) y
  // sincroniza con Supabase con un pequeño debounce por fila.
  const updateCell = (id, key, val) => {
    setRows(rows.map((r) => (r.id === id ? { ...r, [key]: val } : r)));

    clearTimeout(debounceRef.current[id]);
    debounceRef.current[id] = setTimeout(async () => {
      setSavingId(id);
      const row = rows.find((r) => r.id === id);
      await supabase.from(table).update({ [key]: val }).eq('id', id);
      setSavingId(null);
    }, 500);
  };

  const addRow = async () => {
    const { data, error } = await supabase.from(table).insert([newRowDefaults]).select();
    if (!error && data) setRows([...rows, ...data]);
  };

  const removeRow = async (id) => {
    setRows(rows.filter((r) => r.id !== id));
    await supabase.from(table).delete().eq('id', id);
  };

  // ---- Carga masiva ----
  const rowsFromMatrix = (matrix) => {
    if (!matrix.length) return [];
    const firstRow = matrix[0].map((c) => String(c).trim().toLowerCase());
    const looksLikeHeader = columns.some(
      (c) => firstRow.includes(c.label.toLowerCase()) || firstRow.includes(c.key.toLowerCase())
    );
    const dataRows = looksLikeHeader ? matrix.slice(1) : matrix;

    return dataRows
      .filter((r) => r.some((cell) => String(cell).trim() !== ''))
      .map((r) => {
        const obj = {};
        columns.forEach((c, idx) => {
          const raw = r[idx] !== undefined ? r[idx] : '';
          obj[c.key] = c.type === 'number' ? Number(String(raw).replace(/[^0-9.-]/g, '')) || 0 : String(raw).trim();
        });
        return obj;
      });
  };

  const applyImport = async (matrix, mode) => {
    const parsed = rowsFromMatrix(matrix);
    if (!parsed.length) {
      setImportMsg({ ok: false, text: 'No se encontraron filas válidas para importar.' });
      return;
    }

    setImportMsg({ ok: null, text: 'Guardando en la base de datos...' });

    if (mode === 'replace') {
      // Borra todo lo existente en esta tabla antes de insertar el nuevo lote.
      await supabase.from(table).delete().neq('id', 0);
    }

    const { data, error } = await supabase.from(table).insert(parsed).select();

    if (error) {
      setImportMsg({ ok: false, text: `Error al guardar: ${error.message}` });
      return;
    }

    setRows(mode === 'append' ? [...rows, ...data] : data);
    setImportMsg({ ok: true, text: `${data.length} fila(s) ${mode === 'append' ? 'agregadas' : 'cargadas'} y guardadas.` });
    setPasteText('');
    handleRefresh();
  };

  const handlePasteImport = (mode) => {
    if (!pasteText.trim()) {
      setImportMsg({ ok: false, text: 'Pega los datos primero.' });
      return;
    }
    const result = Papa.parse(pasteText.trim(), { skipEmptyLines: true });
    applyImport(result.data, mode);
  };

  const handleFileImport = (e, mode) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const wb = XLSX.read(evt.target.result, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const matrix = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
        applyImport(matrix, mode);
      } catch (err) {
        setImportMsg({ ok: false, text: 'No se pudo leer el archivo. Verifica que sea .csv o .xlsx.' });
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const expectedOrder = columns.map((c) => c.label).join(' · ');

  return (
    <div
      style={{
        background: '#fff',
        borderRadius: 10,
        border: '1px solid #E3E7EC',
        overflow: 'hidden',
        boxShadow: flash ? `0 0 0 2px ${NAVY_LIGHT}55` : '0 1px 2px rgba(16,24,40,0.04)',
        transition: 'box-shadow 0.3s',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', background: NAVY }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Icon size={16} color="#fff" strokeWidth={2} />
          <div>
            <div style={{ color: '#fff', fontWeight: 600, fontSize: 13.5, lineHeight: 1.2 }}>{title}</div>
            <div style={{ color: '#B9C6D8', fontSize: 11, lineHeight: 1.2 }}>{subtitle}</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          {savingId !== null && <Loader2 size={13} color="#B9C6D8" className="spin" />}
          <button
            onClick={() => { setImportOpen((v) => !v); setImportMsg(null); }}
            title="Cargar datos masivamente"
            style={{ display: 'flex', alignItems: 'center', gap: 5, background: importOpen ? RED : 'rgba(255,255,255,0.12)', border: 'none', borderRadius: 6, color: '#fff', fontSize: 11, padding: '5px 8px', cursor: 'pointer' }}
          >
            <Upload size={12} /> Cargar datos
          </button>
          <button
            onClick={handleRefresh}
            title="Refrescar desde la base de datos"
            style={{ display: 'flex', alignItems: 'center', gap: 5, background: 'rgba(255,255,255,0.12)', border: 'none', borderRadius: 6, color: '#fff', fontSize: 11, padding: '5px 8px', cursor: 'pointer' }}
          >
            <RefreshCw size={12} style={{ transform: flash ? 'rotate(360deg)' : 'none', transition: 'transform 0.5s' }} />
            Refrescar
          </button>
        </div>
      </div>

      {importOpen && (
        <div style={{ background: '#FAFBFC', borderBottom: '1px solid #EDEFF2', padding: '12px 14px' }}>
          <div style={{ fontSize: 11, color: '#7C8797', marginBottom: 8 }}>
            Orden esperado de columnas: <strong style={{ color: NAVY }}>{expectedOrder}</strong>
          </div>

          <textarea
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Pega aquí filas copiadas directamente de Excel (Ctrl+V)..."
            rows={3}
            style={{ width: '100%', fontSize: 12, fontFamily: 'inherit', border: '1px solid #DDE2E8', borderRadius: 6, padding: 8, resize: 'vertical', color: NAVY, marginBottom: 8, boxSizing: 'border-box' }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <button onClick={() => handlePasteImport('replace')} style={{ ...smallBtnStyle, background: NAVY, color: '#fff' }}>
              Reemplazar tabla
            </button>
            <button onClick={() => handlePasteImport('append')} style={{ ...smallBtnStyle, background: '#fff', color: NAVY, border: `1px solid ${NAVY}` }}>
              Agregar al final
            </button>
            <span style={{ color: '#C7CDD6', fontSize: 11 }}>o</span>
            <button onClick={() => fileInputRef.current.click()} style={{ ...smallBtnStyle, background: '#fff', color: NAVY_LIGHT, border: '1px dashed #C7CDD6' }}>
              Subir archivo .csv / .xlsx
            </button>
            <input ref={fileInputRef} type="file" accept=".csv,.xlsx,.xls" style={{ display: 'none' }} onChange={(e) => handleFileImport(e, 'replace')} />
            <button onClick={() => { setImportOpen(false); setImportMsg(null); }} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#9AA3B0' }}>
              <X size={15} />
            </button>
          </div>

          {importMsg && (
            <div style={{ marginTop: 8, fontSize: 11.5, display: 'flex', alignItems: 'center', gap: 5, color: importMsg.ok === false ? RED : importMsg.ok === true ? '#1E8E5A' : '#7C8797' }}>
              {importMsg.ok === true && <Check size={13} />}
              {importMsg.text}
            </div>
          )}
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.key} style={{ textAlign: 'left', fontSize: 10.5, letterSpacing: 0.4, textTransform: 'uppercase', color: '#8A94A3', padding: '8px 8px 6px 10px', borderBottom: '1px solid #EDEFF2', fontWeight: 600 }}>
                  {c.label}
                </th>
              ))}
              <th style={{ width: 28 }}></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} style={{ borderBottom: '1px solid #F1F2F5' }}>
                {columns.map((c) => (
                  <td key={c.key} style={{ padding: '2px 6px 2px 8px' }}>
                    <EditableCell value={row[c.key]} type={c.type || 'text'} onChange={(v) => updateCell(row.id, c.key, v)} />
                  </td>
                ))}
                <td>
                  <button
                    onClick={() => removeRow(row.id)}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#C7CDD6' }}
                    onMouseEnter={(e) => (e.currentTarget.style.color = RED)}
                    onMouseLeave={(e) => (e.currentTarget.style.color = '#C7CDD6')}
                  >
                    <Trash2 size={13} />
                  </button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={columns.length + 1} style={{ padding: '18px 10px', textAlign: 'center', color: '#B0B8C3', fontSize: 12 }}>
                  Sin datos todavía — agrega filas o usa "Cargar datos"
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <button
        onClick={addRow}
        style={{ display: 'flex', alignItems: 'center', gap: 6, width: '100%', background: '#FAFBFC', border: 'none', borderTop: '1px solid #EDEFF2', color: NAVY_LIGHT, fontSize: 12, fontWeight: 500, padding: '9px 10px', cursor: 'pointer' }}
      >
        <Plus size={13} /> Agregar fila
      </button>
    </div>
  );
}

const PLANTAS_COLS = [
  { key: 'nombre', label: 'Nombre' },
  { key: 'ciudad', label: 'Ciudad' },
];
const RUTAS_COLS = [
  { key: 'origen', label: 'Origen' },
  { key: 'destino', label: 'Destino' },
  { key: 'distancia_km', label: 'Km', type: 'number' },
  { key: 'tipo_vehiculo', label: 'Vehículo' },
];
const TARIFAS_COLS = [
  { key: 'tipo_vehiculo', label: 'Vehículo' },
  { key: 'costo_por_km', label: '$/km', type: 'number' },
  { key: 'cargo_fijo', label: 'Cargo fijo', type: 'number' },
];

export default function App() {
  const [plantas, setPlantas] = useState([]);
  const [rutas, setRutas] = useState([]);
  const [tarifas, setTarifas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const fetchAll = useCallback(async () => {
    const [p, r, t] = await Promise.all([
      supabase.from('plantas').select('*').order('id'),
      supabase.from('rutas').select('*').order('id'),
      supabase.from('tarifas').select('*').order('id'),
    ]);

    if (p.error || r.error || t.error) {
      setLoadError((p.error || r.error || t.error).message);
      return;
    }
    setPlantas(p.data);
    setRutas(r.data);
    setTarifas(t.data);
    setLoadError(null);
  }, []);

  useEffect(() => {
    fetchAll().finally(() => setLoading(false));
  }, [fetchAll]);

  // ---- Lógica de cálculo protegida: vive solo en este código, nunca en la UI editable ----
  const resultados = useMemo(() => {
    return rutas.map((ruta) => {
      const tarifa = tarifas.find((t) => t.tipo_vehiculo === ruta.tipo_vehiculo);
      const costo = tarifa ? ruta.distancia_km * tarifa.costo_por_km + tarifa.cargo_fijo : null;
      return { ...ruta, costo };
    });
  }, [rutas, tarifas]);

  const totalGeneral = resultados.reduce((acc, r) => acc + (r.costo || 0), 0);

  if (loadError) {
    return (
      <div style={{ padding: 40, fontFamily: 'Arial, sans-serif', color: RED }}>
        <strong>No se pudo conectar a la base de datos.</strong>
        <p style={{ color: '#5A6577', fontSize: 13 }}>{loadError}</p>
        <p style={{ color: '#5A6577', fontSize: 13 }}>
          Revisa que VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY estén configuradas correctamente (ver README.md).
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div style={{ padding: 40, fontFamily: 'Arial, sans-serif', color: '#7C8797', display: 'flex', alignItems: 'center', gap: 8 }}>
        <Loader2 size={16} className="spin" /> Cargando datos...
      </div>
    );
  }

  return (
    <div style={{ fontFamily: "'Helvetica Neue', Arial, sans-serif", background: BG, minHeight: '100vh', padding: '28px 20px' }}>
      <style>{`.spin { animation: spin 1s linear infinite; } @keyframes spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }`}</style>
      <div style={{ maxWidth: 980, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 700, color: NAVY, letterSpacing: -0.3 }}>Herramienta de cálculo</div>
            <div style={{ fontSize: 12.5, color: '#7C8797', marginTop: 2 }}>
              Los datos se guardan automáticamente — no hace falta volver a cargarlos en cada visita
            </div>
          </div>
          <div style={{ background: NAVY, color: '#fff', fontSize: 10.5, fontWeight: 600, padding: '5px 10px', borderRadius: 20, letterSpacing: 0.3 }}>
            Arkitekt Supply Chain
          </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14, marginBottom: 20 }}>
          <DatasetCard
            icon={MapPin}
            title="Plantas"
            subtitle="Tabla 1"
            table="plantas"
            columns={PLANTAS_COLS}
            rows={plantas}
            setRows={setPlantas}
            newRowDefaults={{ nombre: 'Nueva planta', ciudad: '' }}
            onRefetch={fetchAll}
          />
          <DatasetCard
            icon={Truck}
            title="Rutas"
            subtitle="Tabla 2"
            table="rutas"
            columns={RUTAS_COLS}
            rows={rutas}
            setRows={setRutas}
            newRowDefaults={{ origen: '', destino: '', distancia_km: 0, tipo_vehiculo: 'Turbo' }}
            onRefetch={fetchAll}
          />
          <DatasetCard
            icon={DollarSign}
            title="Tarifas"
            subtitle="Tabla 3"
            table="tarifas"
            columns={TARIFAS_COLS}
            rows={tarifas}
            setRows={setTarifas}
            newRowDefaults={{ tipo_vehiculo: '', costo_por_km: 0, cargo_fijo: 0 }}
            onRefetch={fetchAll}
          />
        </div>

        <div style={{ background: '#fff', borderRadius: 10, border: '1px solid #E3E7EC', overflow: 'hidden', boxShadow: '0 1px 2px rgba(16,24,40,0.04)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 16px', background: `linear-gradient(90deg, ${RED}, #A93226)` }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ChevronRight size={16} color="#fff" />
              <span style={{ color: '#fff', fontWeight: 600, fontSize: 13.5 }}>Resultado — Costo de transporte por ruta</span>
            </div>
            <span style={{ color: '#FBD9D4', fontSize: 11 }}>costo = distancia_km × $/km + cargo_fijo</span>
          </div>

          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                {['Ruta', 'Vehículo', 'Km', 'Costo estimado'].map((h) => (
                  <th key={h} style={{ textAlign: h === 'Costo estimado' ? 'right' : 'left', fontSize: 10.5, letterSpacing: 0.4, textTransform: 'uppercase', color: '#8A94A3', padding: '9px 14px', borderBottom: '1px solid #EDEFF2', fontWeight: 600 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resultados.map((r) => (
                <tr key={r.id} style={{ borderBottom: '1px solid #F1F2F5' }}>
                  <td style={{ padding: '9px 14px', fontSize: 13, color: NAVY }}>{r.origen} → {r.destino}</td>
                  <td style={{ padding: '9px 14px', fontSize: 13, color: '#5A6577' }}>{r.tipo_vehiculo}</td>
                  <td style={{ padding: '9px 14px', fontSize: 13, color: '#5A6577' }}>{r.distancia_km}</td>
                  <td style={{ padding: '9px 14px', fontSize: 13, textAlign: 'right', fontWeight: 600, color: r.costo == null ? RED : NAVY }}>
                    {r.costo == null ? 'Sin tarifa' : fmtCOP(r.costo)}
                  </td>
                </tr>
              ))}
              {resultados.length === 0 && (
                <tr>
                  <td colSpan={4} style={{ padding: '18px 10px', textAlign: 'center', color: '#B0B8C3', fontSize: 12 }}>
                    Sin rutas cargadas todavía
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={3} style={{ padding: '11px 14px', fontSize: 12.5, fontWeight: 600, color: '#5A6577' }}>Total general</td>
                <td style={{ padding: '11px 14px', textAlign: 'right', fontSize: 15, fontWeight: 700, color: RED }}>{fmtCOP(totalGeneral)}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        <div style={{ marginTop: 14, fontSize: 11.5, color: '#9AA3B0', textAlign: 'center' }}>
          Los datos se guardan en la base de datos al instante. La fórmula de cálculo vive en el código y no es visible ni editable desde la interfaz.
        </div>
      </div>
    </div>
  );
}
