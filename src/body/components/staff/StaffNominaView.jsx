import React, { useState, useEffect, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { getAllFromTable } from '../../../redux/actions';
import { getCurrentFortnightRange } from '../../../utils/dateUtils';
import {
    Calculator,
    ChevronLeft,
    ChevronRight,
    Clock,
    DollarSign,
    Download,
    ChevronDown,
    ChevronUp,
    Users,
    Calendar as CalendarIcon,
    ExternalLink,
    AlertCircle
} from 'lucide-react';

const MONTH_NAMES = [
    'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
    'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

const formatCurrency = (val) =>
    new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0
    }).format(Math.round(val || 0));

const formatDateStr = (d) => {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

const parseTurnos = (rawTurnos) => {
    let turnos = [];
    if (Array.isArray(rawTurnos)) {
        turnos = rawTurnos;
    } else if (typeof rawTurnos === 'string' && rawTurnos.trim()) {
        try {
            const parsed = JSON.parse(rawTurnos);
            turnos = Array.isArray(parsed) ? parsed : [parsed];
        } catch {
            turnos = [];
        }
    }
    return turnos.map((t) => ({
        fecha: (t.fecha || t.turnoDate || t.date || '').split('T')[0],
        horaInicio: t.horaInicio || t.horaEntrada || t.hora || '',
        horaSalida: t.horaCierre || t.horaSalida || t.horaFin || ''
    }));
};

const calculateShiftDuration = (horaInicio, horaSalida) => {
    if (!horaInicio || !horaSalida || horaSalida === 'PENDING') return 0;
    const partsStart = horaInicio.split(':');
    const partsEnd = horaSalida.split(':');
    if (partsStart.length < 2 || partsEnd.length < 2) return 0;

    const h1 = parseInt(partsStart[0], 10);
    const m1 = parseInt(partsStart[1], 10);
    const h2 = parseInt(partsEnd[0], 10);
    const m2 = parseInt(partsEnd[1], 10);

    if ([h1, m1, h2, m2].some(isNaN)) return 0;
    const duration = (h2 - h1) + (m2 - m1) / 60;
    return duration > 0 ? duration : 0;
};

const parseCuenta = (cuenta) => {
    if (!cuenta) return 'No registrada';
    if (typeof cuenta === 'object') {
        const parts = [cuenta.banco, cuenta.tipo, cuenta.numero].filter(Boolean);
        return parts.length > 0 ? parts.join(' - ') : 'No registrada';
    }
    if (typeof cuenta === 'string' && cuenta.trim()) {
        try {
            const validJson = cuenta.replace(/(\w+):/g, '"$1":').replace(/'/g, '"');
            const obj = JSON.parse(validJson);
            const parts = [obj.banco, obj.tipo, obj.numero].filter(Boolean);
            return parts.length > 0 ? parts.join(' - ') : cuenta;
        } catch {
            return cuenta;
        }
    }
    return 'No registrada';
};

const parseStaffPropinas = (rawPropinas) => {
    if (Array.isArray(rawPropinas)) return rawPropinas;
    if (typeof rawPropinas === 'string' && rawPropinas.trim()) {
        try {
            const parsed = JSON.parse(rawPropinas);
            return Array.isArray(parsed) ? parsed : [parsed];
        } catch {
            return [];
        }
    }
    return [];
};

const StaffNominaView = ({ employees = [] }) => {
    const dispatch = useDispatch();
    const currentFortnight = useMemo(() => getCurrentFortnightRange(), []);

    const [startDate, setStartDate] = useState(currentFortnight.startDate);
    const [endDate, setEndDate] = useState(currentFortnight.endDate);
    const [tipsData, setTipsData] = useState([]);
    const [tipsMode, setTipsMode] = useState('table'); // 'table' | 'staff' | 'none'
    const [hideZeroHours, setHideZeroHours] = useState(false);
    const [expandedIds, setExpandedIds] = useState({});
    const [loadingTips, setLoadingTips] = useState(false);

    useEffect(() => {
        let mounted = true;
        const fetchTips = async () => {
            setLoadingTips(true);
            try {
                const action = await dispatch(getAllFromTable('Propinas'));
                if (mounted && action && Array.isArray(action.payload)) {
                    setTipsData(action.payload);
                }
            } catch (err) {
                console.error('Error cargando propinas para nómina:', err);
            } finally {
                if (mounted) setLoadingTips(false);
            }
        };
        fetchTips();
        return () => {
            mounted = false;
        };
    }, [dispatch]);

    const isCurrentFortnight =
        startDate === currentFortnight.startDate && endDate === currentFortnight.endDate;

    const fortnightLabel = useMemo(() => {
        if (!startDate || !endDate) return 'Periodo personalizado';
        const [sy, sm, sd] = startDate.split('-').map(Number);
        const [ey, em, ed] = endDate.split('-').map(Number);
        if (!sy || !sm || !sd || !ey || !em || !ed) return `${startDate} → ${endDate}`;

        const lastDayOfStartMonth = new Date(sy, sm, 0).getDate();
        if (sy === ey && sm === em) {
            if (sd === 1 && ed === 15) {
                return `1ª Quincena de ${MONTH_NAMES[sm - 1]} ${sy}`;
            }
            if (sd === 16 && ed === lastDayOfStartMonth) {
                return `2ª Quincena de ${MONTH_NAMES[sm - 1]} ${sy}`;
            }
        }
        return `Periodo: ${startDate} al ${endDate}`;
    }, [startDate, endDate]);

    const stepFortnight = (direction) => {
        const [sy, sm, sd] = startDate.split('-').map(Number);
        if (!sy || !sm || !sd) return;

        let targetYear = sy;
        let targetMonth = sm - 1; // 0-indexed
        const isFirstHalf = sd <= 15;

        if (direction > 0) {
            if (isFirstHalf) {
                const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
                setStartDate(formatDateStr(new Date(targetYear, targetMonth, 16)));
                setEndDate(formatDateStr(new Date(targetYear, targetMonth, lastDay)));
            } else {
                const nextMonthDate = new Date(targetYear, targetMonth + 1, 1);
                targetYear = nextMonthDate.getFullYear();
                targetMonth = nextMonthDate.getMonth();
                setStartDate(formatDateStr(new Date(targetYear, targetMonth, 1)));
                setEndDate(formatDateStr(new Date(targetYear, targetMonth, 15)));
            }
        } else {
            if (isFirstHalf) {
                const prevMonthDate = new Date(targetYear, targetMonth - 1, 1);
                targetYear = prevMonthDate.getFullYear();
                targetMonth = prevMonthDate.getMonth();
                const lastDay = new Date(targetYear, targetMonth + 1, 0).getDate();
                setStartDate(formatDateStr(new Date(targetYear, targetMonth, 16)));
                setEndDate(formatDateStr(new Date(targetYear, targetMonth, lastDay)));
            } else {
                setStartDate(formatDateStr(new Date(targetYear, targetMonth, 1)));
                setEndDate(formatDateStr(new Date(targetYear, targetMonth, 15)));
            }
        }
    };

    const selectHalfOfMonth = (half) => {
        const [sy, sm] = startDate.split('-').map(Number);
        const baseYear = sy || new Date().getFullYear();
        const baseMonth = (sm ? sm - 1 : new Date().getMonth());

        if (half === 1) {
            setStartDate(formatDateStr(new Date(baseYear, baseMonth, 1)));
            setEndDate(formatDateStr(new Date(baseYear, baseMonth, 15)));
        } else {
            const lastDay = new Date(baseYear, baseMonth + 1, 0).getDate();
            setStartDate(formatDateStr(new Date(baseYear, baseMonth, 16)));
            setEndDate(formatDateStr(new Date(baseYear, baseMonth, lastDay)));
        }
    };

    const resetToCurrentFortnight = () => {
        const range = getCurrentFortnightRange();
        setStartDate(range.startDate);
        setEndDate(range.endDate);
    };

    const payrollData = useMemo(() => {
        if (!startDate || !endDate) {
            return { rows: [], totals: { hours: 0, basePay: 0, socialSecurity: 0, tips: 0, totalNomina: 0, shifts: 0 } };
        }

        // 1. Total tips from Propinas table in the selected period
        const startObj = new Date(`${startDate}T00:00:00`);
        const endObj = new Date(`${endDate}T23:59:59.999`);

        const totalTableTips = tipsData
            .filter((tip) => {
                if (!tip.tiempo) return false;
                const tipDate = new Date(tip.tiempo);
                return tipDate >= startObj && tipDate <= endObj;
            })
            .reduce((sum, tip) => sum + (parseFloat(tip.cantidad) || 0), 0);

        // 2. Compute hours and shift details per employee
        const preliminary = employees.map((emp) => {
            const allTurnos = parseTurnos(emp.Turnos);
            const periodTurnos = allTurnos
                .filter((t) => t.fecha && t.fecha >= startDate && t.fecha <= endDate)
                .map((t) => ({
                    ...t,
                    duracion: calculateShiftDuration(t.horaInicio, t.horaSalida)
                }))
                .sort((a, b) => a.fecha.localeCompare(b.fecha));

            const horasTrabajadas = periodTurnos.reduce((acc, t) => acc + t.duracion, 0);
            const isActive = emp.Contratacion !== false && emp.Contratacion !== 'false';

            // Legacy staff.Propinas calculation (matches CalculoNomina.jsx / StaffAttendanceTab.jsx)
            const staffPropinasArr = parseStaffPropinas(emp.Propinas);
            const staffTips =
                staffPropinasArr
                    .filter((p) => {
                        const dStr = p.tipDia || p.fecha || '';
                        if (!dStr) return false;
                        const d = new Date(dStr.includes('T') ? dStr : `${dStr}T00:00:00`);
                        return d >= startObj && d <= endObj;
                    })
                    .reduce((sum, p) => sum + (parseFloat(p.tipMonto) || 0), 0) / 1000;

            return {
                emp,
                isActive,
                periodTurnos,
                horasTrabajadas,
                staffTips
            };
        });

        // Filter: show active employees, plus inactive employees only if they have shifts in this period
        const relevant = preliminary.filter((item) => item.isActive || item.periodTurnos.length > 0);

        const totalHoursAll = relevant.reduce((sum, item) => sum + item.horasTrabajadas, 0);
        const tipsHourlyRate = totalHoursAll > 0 ? totalTableTips / totalHoursAll : 0;

        const rows = relevant
            .map((item) => {
                const { emp, isActive, periodTurnos, horasTrabajadas, staffTips } = item;
                const rate = Number(emp.Rate) || 0;
                const basePay = horasTrabajadas * rate;
                const socialSecurity = basePay * 0.1;

                let propinas = 0;
                if (tipsMode === 'table') {
                    propinas = horasTrabajadas * tipsHourlyRate;
                } else if (tipsMode === 'staff') {
                    propinas = staffTips;
                }

                const totalNomina = basePay + socialSecurity + propinas;
                const avgHourly = horasTrabajadas > 0 ? totalNomina / horasTrabajadas : 0;

                return {
                    _id: emp._id,
                    cc: emp.CC,
                    nombre: `${emp.Nombre || ''} ${emp.Apellido || ''}`.trim() || 'Sin nombre',
                    cargo: emp.Cargo || '—',
                    isActive,
                    cuenta: parseCuenta(emp.Cuenta),
                    turnos: periodTurnos,
                    shiftCount: periodTurnos.length,
                    horasTrabajadas,
                    rate,
                    basePay,
                    socialSecurity,
                    propinas,
                    totalNomina,
                    avgHourly
                };
            })
            .filter((row) => (hideZeroHours ? row.horasTrabajadas > 0 || row.shiftCount > 0 : true))
            .sort((a, b) => b.totalNomina - a.totalNomina || a.nombre.localeCompare(b.nombre));

        const totals = rows.reduce(
            (acc, r) => ({
                shifts: acc.shifts + r.shiftCount,
                hours: acc.hours + r.horasTrabajadas,
                basePay: acc.basePay + r.basePay,
                socialSecurity: acc.socialSecurity + r.socialSecurity,
                tips: acc.tips + r.propinas,
                totalNomina: acc.totalNomina + r.totalNomina
            }),
            { shifts: 0, hours: 0, basePay: 0, socialSecurity: 0, tips: 0, totalNomina: 0 }
        );

        return { rows, totals, totalTableTips };
    }, [employees, startDate, endDate, tipsData, tipsMode, hideZeroHours]);

    const toggleExpand = (id) => {
        setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    };

    const handleExportNominaCSV = () => {
        const headers = [
            'Empleado',
            'CC',
            'Cargo',
            'Estado',
            'Cuenta Bancaria',
            'Turnos',
            'Horas Trabajadas',
            'Tarifa Hora',
            'Pago Base',
            'Seg. Social (10%)',
            'Propinas',
            'Nomina Final',
            'Promedio Hora',
            'Periodo'
        ];

        const escapeCell = (val) => {
            const str = String(val ?? '');
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const lines = [
            headers.map(escapeCell).join(','),
            ...payrollData.rows.map((r) =>
                [
                    r.nombre,
                    r.cc || '',
                    r.cargo,
                    r.isActive ? 'Activo' : 'Inactivo',
                    r.cuenta,
                    r.shiftCount,
                    r.horasTrabajadas.toFixed(2),
                    Math.round(r.rate),
                    Math.round(r.basePay),
                    Math.round(r.socialSecurity),
                    Math.round(r.propinas),
                    Math.round(r.totalNomina),
                    Math.round(r.avgHourly),
                    `${startDate} a ${endDate}`
                ]
                    .map(escapeCell)
                    .join(',')
            )
        ];

        const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `nomina_final_${startDate}_a_${endDate}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="bg-white h-full w-full shadow-md rounded-lg flex flex-col border border-gray-200 overflow-hidden">
            {/* Toolbar: Quincena Controls & Options */}
            <div className="p-4 border-b border-gray-200 bg-gray-50/80 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 shrink-0">
                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center bg-white rounded-lg border border-gray-200 shadow-sm overflow-hidden">
                        <button
                            type="button"
                            onClick={() => stepFortnight(-1)}
                            className="px-2.5 py-2 hover:bg-gray-50 text-gray-600 border-r border-gray-200 transition"
                            title="Quincena anterior"
                        >
                            <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={resetToCurrentFortnight}
                            className={`px-3 py-2 text-xs font-bold border-r border-gray-200 transition ${
                                isCurrentFortnight
                                    ? 'bg-blue-50 text-blue-700'
                                    : 'text-gray-700 hover:bg-gray-50'
                            }`}
                        >
                            Quincena Actual
                        </button>
                        <button
                            type="button"
                            onClick={() => stepFortnight(1)}
                            className="px-2.5 py-2 hover:bg-gray-50 text-gray-600 transition"
                            title="Siguiente quincena"
                        >
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>

                    <div className="flex items-center gap-1.5 bg-white px-2 py-1 rounded-lg border border-gray-200 shadow-sm">
                        <button
                            type="button"
                            onClick={() => selectHalfOfMonth(1)}
                            className="px-2.5 py-1 rounded text-xs font-semibold text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition"
                        >
                            1ª (1-15)
                        </button>
                        <button
                            type="button"
                            onClick={() => selectHalfOfMonth(2)}
                            className="px-2.5 py-1 rounded text-xs font-semibold text-gray-700 hover:bg-blue-50 hover:text-blue-700 transition"
                        >
                            2ª (16-Fin)
                        </button>
                    </div>

                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-gray-200 shadow-sm">
                        <CalendarIcon className="w-4 h-4 text-gray-400" />
                        <input
                            type="date"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                            className="text-xs font-medium text-gray-700 outline-none bg-transparent"
                        />
                        <span className="text-gray-400 text-xs">→</span>
                        <input
                            type="date"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                            className="text-xs font-medium text-gray-700 outline-none bg-transparent"
                        />
                    </div>

                    <span className="text-sm font-bold text-gray-800 ml-1">
                        {fortnightLabel}
                    </span>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-gray-200 shadow-sm">
                        <span className="text-xs font-semibold text-gray-500">Propinas:</span>
                        <select
                            value={tipsMode}
                            onChange={(e) => setTipsMode(e.target.value)}
                            className="text-xs font-semibold text-gray-800 bg-transparent outline-none cursor-pointer"
                        >
                            <option value="table">Tabla Propinas (por horas)</option>
                            <option value="staff">Registro en Staff</option>
                            <option value="none">Sin propinas</option>
                        </select>
                    </div>

                    <label className="flex items-center gap-2 text-xs font-medium text-gray-700 bg-white px-3 py-1.5 rounded-lg border border-gray-200 shadow-sm cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={hideZeroHours}
                            onChange={(e) => setHideZeroHours(e.target.checked)}
                            className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                        />
                        Solo con horas
                    </label>

                    <button
                        type="button"
                        onClick={handleExportNominaCSV}
                        disabled={payrollData.rows.length === 0}
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50 text-xs font-semibold shadow-sm transition"
                    >
                        <Download className="w-3.5 h-3.5" />
                        Exportar Nómina CSV
                    </button>
                </div>
            </div>

            {/* KPI Summary Cards */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 p-4 bg-white border-b border-gray-200 shrink-0">
                <div className="bg-indigo-50 border border-indigo-100 rounded-xl p-3 flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
                            Nómina Final Total
                        </span>
                        <p className="text-xl font-bold text-indigo-950 mt-0.5">
                            {formatCurrency(payrollData.totals.totalNomina)}
                        </p>
                    </div>
                    <Calculator className="w-7 h-7 text-indigo-400" />
                </div>

                <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
                            Horas Trabajadas
                        </span>
                        <p className="text-xl font-bold text-blue-950 mt-0.5">
                            {payrollData.totals.hours.toFixed(2)} hrs
                            <span className="text-xs font-normal text-blue-600 ml-1.5">
                                ({payrollData.totals.shifts} turnos)
                            </span>
                        </p>
                    </div>
                    <Clock className="w-7 h-7 text-blue-400" />
                </div>

                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Base + Seg. Social (10%)
                        </span>
                        <p className="text-xl font-bold text-slate-800 mt-0.5">
                            {formatCurrency(payrollData.totals.basePay + payrollData.totals.socialSecurity)}
                        </p>
                    </div>
                    <Users className="w-7 h-7 text-slate-400" />
                </div>

                <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-3 flex items-center justify-between">
                    <div>
                        <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                            Propinas ({loadingTips ? '...' : tipsMode === 'none' ? 'Omitidas' : 'Periodo'})
                        </span>
                        <p className="text-xl font-bold text-emerald-950 mt-0.5">
                            {formatCurrency(payrollData.totals.tips)}
                        </p>
                    </div>
                    <DollarSign className="w-7 h-7 text-emerald-400" />
                </div>
            </div>

            {/* Table */}
            <div className="flex-1 overflow-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-gray-50 sticky top-0 z-10 shadow-sm">
                        <tr>
                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Empleado
                            </th>
                            <th className="px-4 py-3 text-left text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Cuenta Bancaria
                            </th>
                            <th className="px-3 py-3 text-center text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Turnos
                            </th>
                            <th className="px-3 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Horas
                            </th>
                            <th className="px-3 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Tarifa/Hr
                            </th>
                            <th className="px-3 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Pago Base
                            </th>
                            <th className="px-3 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Seg. Social (10%)
                            </th>
                            <th className="px-3 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Propinas
                            </th>
                            <th className="px-4 py-3 text-right text-xs font-bold text-indigo-700 uppercase tracking-wider bg-indigo-50/60">
                                Nómina Final
                            </th>
                            <th className="px-3 py-3 text-right text-xs font-bold text-gray-500 uppercase tracking-wider">
                                Prom./Hr
                            </th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-100">
                        {payrollData.rows.length === 0 ? (
                            <tr>
                                <td colSpan="10" className="px-6 py-16 text-center text-gray-400">
                                    <div className="flex flex-col items-center gap-2">
                                        <AlertCircle className="w-8 h-8 opacity-30" />
                                        <p className="font-medium">No hay registros de nómina para esta quincena.</p>
                                    </div>
                                </td>
                            </tr>
                        ) : (
                            payrollData.rows.map((row) => {
                                const isExpanded = !!expandedIds[row._id];
                                return (
                                    <React.Fragment key={row._id}>
                                        <tr
                                            onClick={() => toggleExpand(row._id)}
                                            className={`hover:bg-blue-50/40 transition cursor-pointer ${
                                                !row.isActive ? 'bg-gray-50/70' : ''
                                            }`}
                                        >
                                            <td className="px-4 py-3 whitespace-nowrap">
                                                <div className="flex items-center gap-2">
                                                    {isExpanded ? (
                                                        <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                                                    ) : (
                                                        <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                                                    )}
                                                    <div>
                                                        <div className="font-bold text-gray-900 flex items-center gap-2">
                                                            {row.nombre}
                                                            {!row.isActive && (
                                                                <span className="px-1.5 py-0.5 text-[10px] font-semibold rounded bg-gray-200 text-gray-600">
                                                                    Inactivo
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div className="text-xs text-gray-500">
                                                            {row.cargo} {row.cc ? `· CC ${row.cc}` : ''}
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600 max-w-[200px] truncate" title={row.cuenta}>
                                                {row.cuenta}
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-center">
                                                <span className="px-2 py-0.5 rounded-full text-xs font-semibold bg-gray-100 text-gray-700">
                                                    {row.shiftCount}
                                                </span>
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-right font-mono font-semibold text-gray-800">
                                                {row.horasTrabajadas.toFixed(2)}
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-right font-mono text-gray-600">
                                                {formatCurrency(row.rate)}
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-right font-mono text-gray-700">
                                                {formatCurrency(row.basePay)}
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-right font-mono text-gray-600">
                                                {formatCurrency(row.socialSecurity)}
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-right font-mono text-emerald-700 font-medium">
                                                {formatCurrency(row.propinas)}
                                            </td>
                                            <td className="px-4 py-3 whitespace-nowrap text-right font-mono font-bold text-indigo-700 bg-indigo-50/40">
                                                {formatCurrency(row.totalNomina)}
                                            </td>
                                            <td className="px-3 py-3 whitespace-nowrap text-right font-mono text-xs text-amber-700 font-semibold">
                                                {formatCurrency(row.avgHourly)}
                                            </td>
                                        </tr>

                                        {isExpanded && (
                                            <tr className="bg-slate-50/90">
                                                <td colSpan="10" className="px-6 py-4 border-t border-b border-slate-200">
                                                    <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 mb-3">
                                                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                                                            Detalle de turnos ({row.turnos.length}) — {row.nombre}
                                                        </h4>
                                                        {row.cc && (
                                                            <a
                                                                href={`/staff-details/${row.cc}?desde=${startDate}&hasta=${endDate}`}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                onClick={(e) => e.stopPropagation()}
                                                                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-800 no-underline"
                                                            >
                                                                Abrir ficha y editar turnos
                                                                <ExternalLink className="w-3.5 h-3.5" />
                                                            </a>
                                                        )}
                                                    </div>

                                                    {row.turnos.length === 0 ? (
                                                        <p className="text-xs text-slate-400 italic">
                                                            Sin turnos registrados en este periodo.
                                                        </p>
                                                    ) : (
                                                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                                                            {row.turnos.map((t, idx) => (
                                                                <div
                                                                    key={idx}
                                                                    className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between text-xs"
                                                                >
                                                                    <div>
                                                                        <div className="font-bold text-slate-700">{t.fecha}</div>
                                                                        <div className="text-slate-500">
                                                                            {t.horaInicio || '--:--'} - {t.horaSalida || '--:--'}
                                                                        </div>
                                                                    </div>
                                                                    <span className="font-mono font-bold text-blue-600">
                                                                        {t.duracion.toFixed(2)}h
                                                                    </span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                );
                            })
                        )}
                    </tbody>
                    {payrollData.rows.length > 0 && (
                        <tfoot className="bg-gray-100 sticky bottom-0 border-t-2 border-gray-300 font-bold text-sm">
                            <tr>
                                <td colSpan="2" className="px-4 py-3 text-gray-800">
                                    TOTALES ({payrollData.rows.length} empleados)
                                </td>
                                <td className="px-3 py-3 text-center text-gray-700">
                                    {payrollData.totals.shifts}
                                </td>
                                <td className="px-3 py-3 text-right font-mono text-gray-900">
                                    {payrollData.totals.hours.toFixed(2)}
                                </td>
                                <td className="px-3 py-3 text-right text-gray-400">—</td>
                                <td className="px-3 py-3 text-right font-mono text-gray-900">
                                    {formatCurrency(payrollData.totals.basePay)}
                                </td>
                                <td className="px-3 py-3 text-right font-mono text-gray-800">
                                    {formatCurrency(payrollData.totals.socialSecurity)}
                                </td>
                                <td className="px-3 py-3 text-right font-mono text-emerald-700">
                                    {formatCurrency(payrollData.totals.tips)}
                                </td>
                                <td className="px-4 py-3 text-right font-mono text-indigo-800 bg-indigo-100/70">
                                    {formatCurrency(payrollData.totals.totalNomina)}
                                </td>
                                <td className="px-3 py-3 text-right text-gray-400">—</td>
                            </tr>
                        </tfoot>
                    )}
                </table>
            </div>
        </div>
    );
};

export default StaffNominaView;
