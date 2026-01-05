// @ts-nocheck
import React, { useState, useEffect, useCallback, useMemo, memo } from 'react';
import { 
  LogOut, Plus, Search, Filter, ChevronDown, Star, ArrowLeft, Clock, 
  Upload, FileJson, Save, ListChecks, Lock,
  BookOpen, Activity, Trash2, X, AlertTriangle, FileText,
  User, Paperclip, MessageSquare, 
  Dumbbell, Brain, BriefcaseMedical, MapPin, 
  Users, Pill, Hash, PlusCircle, CheckCircle2, HelpCircle, AlertOctagon,
  Download, Send, Thermometer, Zap, Sparkles, Loader2, ClipboardList,
  Printer, FileDown, Settings, Key, Check
} from 'lucide-react';
import { initializeApp } from 'firebase/app';
import { getAnalytics } from "firebase/analytics";
import { 
  getAuth, signInAnonymously, onAuthStateChanged, type User as FirebaseUser
} from 'firebase/auth';
import { 
  getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot, updateDoc, 
  query, orderBy, addDoc, getDoc
} from 'firebase/firestore';

/**
 * -----------------------------------------
 * CONFIGURAZIONE DI PRODUZIONE (CasaParky)
 * -----------------------------------------
 */
const firebaseConfig = {
  apiKey: "AIzaSyA2JWB1Y0dI0MqYmdpKmGynhtfldfbv5q8",
  authDomain: "casaparky.firebaseapp.com",
  projectId: "casaparky",
  storageBucket: "casaparky.firebasestorage.app",
  messagingSenderId: "547934372114",
  appId: "1:547934372114:web:cc713f0295b591d68333cb",
  measurementId: "G-6JF5MXTV8K"
};

// Inizializzazione Servizi
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Analytics (opzionale, con controllo errore)
if (typeof window !== 'undefined') {
  try { getAnalytics(app); } catch (e) { console.log("Analytics non attivo in locale"); }
}

const APP_VERSION = '5.0.1 (Stable Full)';

/**
 * PATH HELPER
 */
const getCollections = () => {
  return {
    patients: collection(db, 'patients'),
    getDiary: (patientId: string) => collection(db, 'patients', patientId, 'diary')
  };
};

/**
 * COSTANTI & DATI
 */
const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string; priority: number }> = {
  active: { label: 'Attivo', bg: 'bg-green-100', color: 'text-green-800', priority: 10 },
  waiting: { label: 'In Attesa', bg: 'bg-yellow-100', color: 'text-yellow-800', priority: 5 },
  archived: { label: 'Archiviato', bg: 'bg-slate-100', color: 'text-slate-600', priority: 0 },
  critical: { label: 'Critico', bg: 'bg-red-100', color: 'text-red-800', priority: 20 },
  favorite: { label: 'Preferito', bg: 'bg-purple-100', color: 'text-purple-800', priority: 15 }
};

const STATUS_ENTRIES = Object.entries(STATUS_CONFIG);

const PARKINSON_DRUGS_DB = [
  "Madopar (Levodopa/Benserazide)", "Sinemet (Levodopa/Carbidopa)", "Sirio (Melevodopa)",
  "Mirapexin (Pramipexolo)", "Requip (Ropinirolo)", "Neupro (Rotigotina cerotto)",
  "Azilect (Rasagilina)", "Jumex (Selegilina)", "Xadago (Safinamide)",
  "Ongentys (Opicapone)", "Comtan (Entacapone)", "Stalevo",
  "Amantadina", "Artane (Triesifenidile)", "Akineton (Biperidene)",
  "Duodopa (Gel intestinale)", "Apomorfina (Penna/Infusione)"
];

const DISCIPLINES_OPT = [
  "Tecno Body (Posturale)", "Walker View (Cammino)", "Tapis Roulant", 
  "Fisioterapia Manuale", "Logopedia", "Terapia Occupazionale", 
  "Psicologia", "Visita Neurologica", "Altro"
];

const SECTIONS_CONFIG: any = {
  pre_colloquio: { title: "1. Pre-Colloquio & Triage", icon: ListChecks, color: "emerald" },
  history: { title: "2. Anamnesi Patologica", icon: Activity, color: "blue" },
  lifestyle: { title: "3. Stile di Vita", icon: User, color: "orange" },
  clin_motor: { title: "4. Valutazione Motoria (UPDRS III Sim)", icon: Dumbbell, color: "red" },
  clin_autonomy: { title: "5. Autonomia (ADL - UPDRS II)", icon: CheckCircle2, color: "purple" },
  clin_neuro: { title: "6. Non-Motori & Neuropsichiatrici", icon: Brain, color: "indigo" },
  clin_complications: { title: "7. Complicazioni Motorie (UPDRS IV)", icon: Zap, color: "amber" }, 
  clin_therapy_goals: { title: "8. Obiettivi & Terapia", icon: Pill, color: "teal" }
};

const QUESTION_BANK = [
  { id: 'reason_visit', section: 'pre_colloquio', type: 'text', text_it: 'Motivo principale della visita', showInAnamnesis: true, placeholder: "Es. Controllo periodico, peggioramento tremore..." },
  { id: 'symptoms_onset', section: 'pre_colloquio', type: 'text', text_it: 'Esordio sintomi (anno e modalità)', showInAnamnesis: true },
  { id: 'falls_last_month', section: 'pre_colloquio', type: 'yes_no', text_it: 'Cadute nell\'ultimo mese?', showInAnamnesis: true, hasDetail: true, detailTrigger: 'si', detailPlaceholder: 'Quante volte? In che circostanze?' },
  { id: 'freezing_episodes', section: 'pre_colloquio', type: 'yes_no', text_it: 'Episodi di Freezing (blocco motorio)?', showInAnamnesis: true },
  { id: 'comorbidities', section: 'history', type: 'multi_select', text_it: 'Comorbilità', options: ['Ipertensione', 'Diabete', 'Cardiopatia', 'Depressione', 'Ansia', 'Insonnia', 'Osteoporosi', 'Artrosi'], showInAnamnesis: true },
  { id: 'surgeries', section: 'history', type: 'text', text_it: 'Interventi Chirurgici rilevanti', showInAnamnesis: true },
  { id: 'familiartiy', section: 'history', type: 'yes_no', text_it: 'Familiarità per Parkinson o demenze?', showInAnamnesis: true, hasDetail: true, detailTrigger: 'si', detailPlaceholder: 'Chi? (Madre, Padre, Fratelli...)' },
  { id: 'physical_activity', section: 'lifestyle', type: 'multi_choice', text_it: 'Attività Fisica', options: ['Sedentario', 'Leggera (camminate saltuarie)', 'Moderata (sport 2-3v/sett)', 'Intensa (sport quotidiano)'], showInAnamnesis: true },
  { id: 'diet', section: 'lifestyle', type: 'multi_choice', text_it: 'Regime Alimentare', options: ['Libero', 'Iproteico a pranzo', 'Vegetariano/Vegano', 'Disfagia (consistenza modificata)'], showInAnamnesis: true },
  { id: 'alcohol_smoke', section: 'lifestyle', type: 'text', text_it: 'Fumo / Alcool', placeholder: "Es. 10 sigarette/die, vino ai pasti...", showInAnamnesis: true },
  { id: 'speech', section: 'clin_motor', type: 'scale_0_4', text_it: 'Linguaggio (Speech)', helpText: '0=Normale, 4=Incomprensibile', showInAnamnesis: true },
  { id: 'facial_expr', section: 'clin_motor', type: 'scale_0_4', text_it: 'Mimica Facciale', helpText: '0=Normale, 4=Facies amimica grave', showInAnamnesis: true },
  { id: 'tremor_rest', section: 'clin_motor', type: 'scale_0_4', text_it: 'Tremore a riposo', helpText: '0=Assente, 4=Grave, costante', showInAnamnesis: true },
  { id: 'rigidity_neck', section: 'clin_motor', type: 'scale_0_4', text_it: 'Rigidità (Collo)', showInAnamnesis: true },
  { id: 'rigidity_ue', section: 'clin_motor', type: 'scale_0_4', text_it: 'Rigidità (Arti Superiori)', showInAnamnesis: true },
  { id: 'finger_tapping', section: 'clin_motor', type: 'scale_0_4', text_it: 'Finger Tapping', helpText: '0=Normale, 4=Appena eseguibile', showInAnamnesis: true },
  { id: 'hand_movements', section: 'clin_motor', type: 'scale_0_4', text_it: 'Movimenti delle mani (apertura/chiusura)', showInAnamnesis: true },
  { id: 'arising_chair', section: 'clin_motor', type: 'scale_0_4', text_it: 'Alzarsi dalla sedia', helpText: '0=Normale, 4=Impossibile senza aiuto', showInAnamnesis: true },
  { id: 'posture', section: 'clin_motor', type: 'scale_0_4', text_it: 'Postura', helpText: '0=Normale eretta, 4=Grave flessione', showInAnamnesis: true },
  { id: 'gait', section: 'clin_motor', type: 'scale_0_4', text_it: 'Cammino', helpText: '0=Normale, 4=Impossibile anche con aiuto', showInAnamnesis: true },
  { id: 'bradykinesia_global', section: 'clin_motor', type: 'scale_0_4', text_it: 'Bradicinesia Corporea Globale', showInAnamnesis: true },
  { id: 'swallowing', section: 'clin_autonomy', type: 'scale_0_4', text_it: 'Deglutizione', helpText: '0=Normale, 4=Sondino nasogastrico/PEG', showInAnamnesis: true },
  { id: 'cutting_food', section: 'clin_autonomy', type: 'scale_0_4', text_it: 'Tagliare cibo / Maneggiare posate', showInAnamnesis: true },
  { id: 'dressing', section: 'clin_autonomy', type: 'scale_0_4', text_it: 'Vestirsi', showInAnamnesis: true },
  { id: 'hygiene', section: 'clin_autonomy', type: 'scale_0_4', text_it: 'Igiene personale', showInAnamnesis: true },
  { id: 'turning_in_bed', section: 'clin_autonomy', type: 'scale_0_4', text_it: 'Girarsi nel letto', showInAnamnesis: true },
  { id: 'walking_adl', section: 'clin_autonomy', type: 'scale_0_4', text_it: 'Camminare (Vita quotidiana)', showInAnamnesis: true },
  { id: 'cognitive_state', section: 'clin_neuro', type: 'multi_choice', text_it: 'Stato Cognitivo', options: ['Normale', 'Lieve decadimento (MCI)', 'Demenza lieve', 'Demenza moderata', 'Demenza grave'], showInAnamnesis: true },
  { id: 'hallucinations', section: 'clin_neuro', type: 'yes_no', text_it: 'Allucinazioni o psicosi?', showInAnamnesis: true },
  { id: 'depression', section: 'clin_neuro', type: 'scale_0_4', text_it: 'Umore Depresso', helpText: '0=Assente, 4=Grave/Suicidario', showInAnamnesis: true },
  { id: 'anxiety', section: 'clin_neuro', type: 'scale_0_4', text_it: 'Ansia', showInAnamnesis: true },
  { id: 'apathy', section: 'clin_neuro', type: 'scale_0_4', text_it: 'Apatia', showInAnamnesis: true },
  { id: 'sleep_problems', section: 'clin_neuro', type: 'multi_select', text_it: 'Disturbi del Sonno', options: ['Nessuno', 'Insonnia iniziale', 'Risvegli notturni', 'RBD (Sogni vividi/agiti)', 'Sonnolenza diurna'], showInAnamnesis: true },
  { id: 'pain', section: 'clin_neuro', type: 'scale_0_4', text_it: 'Dolore (Non spiegato altrimenti)', showInAnamnesis: true },
  { id: 'urinary', section: 'clin_neuro', type: 'multi_select', text_it: 'Disturbi Urinari', options: ['Nessuno', 'Urgenza', 'Frequenza', 'Nicturia', 'Incontinenza'], showInAnamnesis: true },
  { id: 'constipation', section: 'clin_neuro', type: 'yes_no', text_it: 'Stipsi?', showInAnamnesis: true },
  { id: 'orthostatics', section: 'clin_neuro', type: 'yes_no', text_it: 'Ipotensione Ortostatica (capogiri alzandosi)?', showInAnamnesis: true },
  { id: 'dyskinesias_duration', section: 'clin_complications', type: 'scale_0_4', text_it: 'Durata delle Discinesie', helpText: '0=Assenti, 4= >75% del giorno', showInAnamnesis: true },
  { id: 'dyskinesias_disability', section: 'clin_complications', type: 'scale_0_4', text_it: 'Disabilità da Discinesie', helpText: '0=Nessuna, 4=Invalidante', showInAnamnesis: true },
  { id: 'painful_dyskinesias', section: 'clin_complications', type: 'yes_no', text_it: 'Discinesie dolorose?', showInAnamnesis: true },
  { id: 'off_time', section: 'clin_complications', type: 'scale_0_4', text_it: 'Tempo in OFF (blocco)', helpText: '0=Assente, 4= >75% del giorno', showInAnamnesis: true },
  { id: 'off_impact', section: 'clin_complications', type: 'scale_0_4', text_it: 'Impatto funzionale dell\'OFF', showInAnamnesis: true },
  { id: 'early_morning_dystonia', section: 'clin_complications', type: 'yes_no', text_it: 'Distonia del risveglio?', showInAnamnesis: true },
  { id: 'patient_goal_main', section: 'clin_therapy_goals', type: 'text', text_it: 'Obiettivo prioritario del paziente', placeholder: "Es. Migliorare il cammino, ridurre tremore...", showInAnamnesis: true },
  { id: 'caregiver_goal', section: 'clin_therapy_goals', type: 'text', text_it: 'Obiettivo prioritario del caregiver', showInAnamnesis: true },
  { id: 'therapy_adherence', section: 'clin_therapy_goals', type: 'scale_0_4', text_it: 'Aderenza alla terapia farmacologica', helpText: '0=Ottima, 4=Nessuna aderenza', showInAnamnesis: true },
];

const generateUniqueCode = () => {
  return 'P-' + Math.random().toString(36).substr(2, 6).toUpperCase();
};

/**
 * PDF UTILITIES
 */
const loadPdfLibs = async () => {
  if (window.jspdf && window.jspdf.jsPDF) return;
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
    script.onload = resolve; script.onerror = reject;
    document.head.appendChild(script);
  });
  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.5.29/jspdf.plugin.autotable.min.js";
    script.onload = resolve; script.onerror = reject;
    document.head.appendChild(script);
  });
};

const generateClinicalPDF = async (anagrafica, clinicalData) => {
  try {
    await loadPdfLibs();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;

    // Header
    doc.setFillColor(30, 64, 175); doc.rect(0, 0, pageWidth, 40, 'F');
    doc.setTextColor(255, 255, 255); doc.setFontSize(22); doc.text("ParkyMed", 15, 20);
    doc.setFontSize(12); doc.text("Report Clinico Completo", 15, 30);
    doc.text(`ID: ${anagrafica.uniqueCode || 'N/A'}`, pageWidth - 60, 20);
    doc.text(`Data: ${new Date().toLocaleDateString()}`, pageWidth - 60, 30);

    let yPos = 55;
    doc.setTextColor(0, 0, 0); doc.setFontSize(14); doc.setFont("helvetica", "bold");
    doc.text(`Paziente: ${anagrafica.cognome || ''} ${anagrafica.nome || ''}`, 15, yPos);
    yPos += 7; doc.setFontSize(10); doc.setFont("helvetica", "normal");
    doc.text(`Nato il: ${anagrafica.dataNascita || '-'} | CF: ${anagrafica.cf || '-'}`, 15, yPos);
    yPos += 15;

    // Iterazione Sezioni
    Object.keys(SECTIONS_CONFIG).forEach(sectionKey => {
      const questions = QUESTION_BANK.filter(q => q.section === sectionKey && q.showInAnamnesis);
      const hasData = questions.some(q => clinicalData.responses?.[q.id]);
      
      if (hasData) {
        if (yPos > 270) { doc.addPage(); yPos = 20; }
        doc.setFontSize(12); doc.setFont("helvetica", "bold"); doc.setTextColor(30, 64, 175);
        doc.text(SECTIONS_CONFIG[sectionKey].title, 15, yPos);
        doc.line(15, yPos + 2, pageWidth - 15, yPos + 2);
        yPos += 10;
        
        doc.setTextColor(0,0,0); doc.setFontSize(10);
        questions.forEach(q => {
           const ans = clinicalData.responses?.[q.id];
           if (ans) {
             if (yPos > 275) { doc.addPage(); yPos = 20; }
             doc.setFont("helvetica", "bold");
             doc.text(q.text_it, 15, yPos);
             doc.setFont("helvetica", "normal");
             let val = Array.isArray(ans) ? ans.join(", ") : String(ans);
             if(q.type === 'scale_0_4') val += '/4';
             doc.text(val, 15, yPos + 5);
             yPos += 12;
           }
        });
        yPos += 5;
      }
    });

    doc.save(`ParkyMed_${anagrafica.cognome}_${new Date().toISOString().slice(0,10)}.pdf`);
  } catch (e) { alert("Errore PDF: " + e.message); }
};

const generateDiaryPDF = async (patientName, notes, filterType) => {
  try {
    await loadPdfLibs();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.width;

    // Filter Data
    const filteredNotes = notes.filter(n => filterType === 'all' || n.type === filterType);
    
    // Header
    doc.setFillColor(30, 64, 175);
    doc.rect(0, 0, pageWidth, 30, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(18);
    doc.text("Diario Clinico", 15, 15);
    doc.setFontSize(10);
    doc.text(`Paziente: ${patientName}`, 15, 22);
    doc.text(`Filtro: ${filterType === 'all' ? 'Tutto' : filterType === 'session' ? 'Solo Sessioni' : 'Solo Note'}`, pageWidth - 50, 22);

    // Table Data
    const tableData = filteredNotes.map(n => [
       new Date(n.createdAt).toLocaleDateString() + ' ' + new Date(n.createdAt).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'}),
       n.type === 'session' ? `Sessione: ${n.session?.discipline || 'Gen.'}` : 'Nota',
       n.author,
       n.content + (n.session?.fileName ? `\n[Allegato: ${n.session.fileName}]` : '')
    ]);

    doc.autoTable({
       startY: 40,
       head: [['Data', 'Tipo', 'Autore', 'Contenuto']],
       body: tableData,
       theme: 'striped',
       headStyles: { fillColor: [30, 64, 175] },
       columnStyles: {
          0: { cellWidth: 35 },
          1: { cellWidth: 40 },
          2: { cellWidth: 35 },
          3: { cellWidth: 'auto' }
       }
    });

    doc.save(`ParkyMed_Diario_${patientName}_${filterType}.pdf`);

  } catch (e) {
    console.error(e);
    alert("Errore generazione PDF: " + e);
  }
};

/**
 * SHARED COMPONENTS
 */
const GlobalStyles = () => (
  <style>{`
    .animate-fadeIn { animation: fadeIn 0.3s ease-in-out; }
    @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
    .cursor-wait { cursor: wait; }
    .markdown-prose p { margin-bottom: 0.5rem; }
    .markdown-prose strong { font-weight: 700; color: #1e3a8a; }
    .markdown-prose ul { list-style-type: disc; padding-left: 1.2rem; margin-bottom: 0.5rem; }
    /* Scrollbar minimalista */
    ::-webkit-scrollbar { width: 6px; height: 6px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 3px; }
    ::-webkit-scrollbar-thumb:hover { background: #94a3b8; }
  `}</style>
);

const ToastNotification = ({ notification, onClose }: { notification: any, onClose: () => void }) => {
  if (!notification) return null;
  return (
    <div className={`fixed bottom-4 right-4 p-4 rounded-lg shadow-lg text-white flex items-center gap-2 animate-fadeIn z-50 ${
      notification.type === 'error' ? 'bg-red-600' : 
      notification.type === 'warning' ? 'bg-orange-500' : 
      notification.type === 'success' ? 'bg-green-600' : 'bg-blue-600'
    }`}>
      <span>{notification.message}</span>
      <button onClick={onClose} className="ml-2 hover:bg-white/20 rounded-full p-1"><X size={14}/></button>
    </div>
  );
};

const Section = ({ title, icon: Icon, isOpen, onToggle, children, color = 'blue' }: any) => (
  <div className={`border border-${color}-200 rounded-xl overflow-hidden shadow-sm bg-white transition-all mb-4`}>
    <button onClick={onToggle} className={`w-full flex items-center justify-between p-4 bg-${color}-50 hover:bg-${color}-100 transition-colors`}>
      <div className="flex items-center gap-3">
        {Icon && <Icon className={`text-${color}-600`} size={20} />}
        <span className={`font-bold text-${color}-900`}>{title}</span>
      </div>
      <ChevronDown className={`text-${color}-400 transform transition-transform ${isOpen ? 'rotate-180' : ''}`} size={20}/>
    </button>
    {isOpen && <div className="p-6 border-t border-slate-100 animate-fadeIn">{children}</div>}
  </div>
);

const InputField = ({ label, name, value, onChange, type = "text", required, placeholder }: any) => (
  <div className="w-full">
    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">{label} {required && <span className="text-red-500">*</span>}</label>
    <input 
      type={type} 
      name={name} 
      value={value || ''} 
      onChange={onChange} 
      placeholder={placeholder}
      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all" 
    />
  </div>
);

const TextAreaField = ({ name, value, onChange, rows = 3, placeholder }: any) => (
  <textarea 
    name={name} 
    value={value || ''} 
    onChange={onChange} 
    rows={rows} 
    placeholder={placeholder}
    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all resize-none" 
  />
);

const SelectField = ({ label, name, value, onChange, options }: any) => (
  <div className="w-full">
    <label className="block text-xs font-bold text-slate-500 uppercase mb-1">{label}</label>
    <select 
      name={name} 
      value={value || ''} 
      onChange={onChange} 
      className="w-full p-3 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none"
    >
      <option value="">Seleziona...</option>
      {options.map((o: string) => <option key={o} value={o}>{o}</option>)}
    </select>
  </div>
);

const StatusSelector = ({ currentStatus, onSelect }: { currentStatus: string, onSelect: (s: string) => void }) => {
  return (
    <div className="relative group">
      <button className={`w-3 h-3 rounded-full ${STATUS_CONFIG[currentStatus]?.bg.replace('bg-', 'bg-') || 'bg-slate-300'} ring-2 ring-offset-2 ring-transparent group-hover:ring-blue-200 transition-all`} title="Cambia stato" />
      <div className="absolute top-full left-0 mt-2 bg-white rounded-lg shadow-xl border border-slate-100 p-1 hidden group-hover:block min-w-[150px] z-50">
        <div className="text-xs font-bold text-slate-400 px-2 py-1 uppercase tracking-wider">Imposta Stato</div>
        {STATUS_ENTRIES.map(([key, conf]) => (
          <button
            key={key}
            onClick={(e) => { e.stopPropagation(); onSelect(key); }}
            className={`w-full text-left px-3 py-2 text-sm rounded-md flex items-center gap-2 hover:bg-slate-50 ${currentStatus === key ? 'bg-blue-50 text-blue-700' : 'text-slate-700'}`}
          >
            <span className={`w-2 h-2 rounded-full ${conf.bg.replace('bg-', 'bg-')}`}></span>
            {conf.label}
          </button>
        ))}
      </div>
    </div>
  );
};

// --- GEMINI SERVICE ---
const callGeminiAnalysis = async (clinicalData: any, anagrafica: any) => {
  const apiKey = ""; // Injected by environment
  const prompt = `
    Sei un assistente clinico esperto in malattia di Parkinson. Analizza i seguenti dati strutturati di un paziente.
    
    Dati Paziente:
    Nome: ${anagrafica.nome} ${anagrafica.cognome}
    Età: ${new Date().getFullYear() - new Date(anagrafica.dataNascita).getFullYear()} anni circa.
    
    Dati Clinici (JSON):
    ${JSON.stringify(clinicalData, null, 2)}
    
    Legenda Question Bank (per interpretare gli ID):
    ${JSON.stringify(QUESTION_BANK.map(q => ({id: q.id, text: q.text_it})), null, 2)}

    COMPITO:
    Genera un report clinico in Italiano (max 200 parole) strutturato come segue:
    1. **Stato Generale**: Sintesi della condizione motoria e non motoria basata sui punteggi (0-4).
    2. **Criticità (Red Flags)**: Elenca eventuali punteggi alti (3 o 4) o risposte "Sì" a domande critiche (cadute, allucinazioni, freezing).
    3. **Suggerimenti**: Brevi spunti per la terapia o l'assistenza basati sui dati.

    Usa un tono professionale medico. Usa formattazione Markdown semplice.
  `;

  try {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-09-2025:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    const data = await response.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || "Impossibile generare l'analisi al momento.";
  } catch (e) {
    console.error("Gemini Error", e);
    return "Errore di connessione al servizio AI.";
  }
};

// --- CLINICAL COMPONENTS ---

const QuestionRenderer = memo(({ question, value, noteValue, detailValue, flagValue, onChange, onFlagChange, hideExtras }: any) => {
  const [showHelp, setShowHelp] = useState(false);
  const handleChange = useCallback((e: any) => { let val = e.target.value; if (question.type === 'number') val = parseFloat(val); onChange(question.id, val); }, [question.id, question.type, onChange]);
  const handleNoteChange = useCallback((e: any) => onChange(question.id + '_note', e.target.value), [question.id, onChange]);
  const handleDetailChange = useCallback((e: any) => onChange(question.id + '_detail', e.target.value), [question.id, onChange]);
  const toggleMultiSelect = useCallback((option: string) => { const current = Array.isArray(value) ? value : []; if (current.includes(option)) { onChange(question.id, current.filter((item: any) => item !== option)); } else { if (question.maxSelections && current.length >= question.maxSelections) return; onChange(question.id, [...current, option]); } }, [value, question.id, question.maxSelections, onChange]);
  const handleFlagClick = useCallback((color: string) => { const newValue = flagValue === color ? null : color; onFlagChange(question.id, newValue); }, [flagValue, question.id, onFlagChange]);
  
  const FlagControls = () => (
    <div className="flex items-center gap-2 ml-4">
      <button onClick={() => handleFlagClick('green')} className={`w-3 h-3 rounded-full border border-green-500 transition-all ${flagValue === 'green' ? 'bg-green-500 scale-125 ring-2 ring-green-200' : 'bg-transparent hover:bg-green-100'}`} title="Tutto ok" />
      <button onClick={() => handleFlagClick('orange')} className={`w-3 h-3 rounded-full border border-orange-500 transition-all ${flagValue === 'orange' ? 'bg-orange-500 scale-125 ring-2 ring-orange-200' : 'bg-transparent hover:bg-orange-100'}`} title="Attenzione" />
      <button onClick={() => handleFlagClick('red')} className={`w-3 h-3 rounded-full border border-red-500 transition-all ${flagValue === 'red' ? 'bg-red-500 scale-125 ring-2 ring-red-200' : 'bg-transparent hover:bg-red-100'}`} title="Criticità" />
    </div>
  );
  
  const renderMainContent = () => {
    if (question.type === 'scale_0_4') return <div className="flex gap-2 flex-wrap">{[0, 1, 2, 3, 4].map(score => <button key={score} onClick={() => onChange(question.id, score)} className={`w-10 h-10 rounded-full font-bold transition-all border ${value === score ? 'bg-blue-600 text-white border-blue-600 scale-110 shadow-md' : 'bg-white text-gray-500 border-gray-300 hover:bg-blue-50'}`}>{score}</button>)}</div>;
    if (question.type === 'yes_no') return <div className="flex gap-3">{[{label: 'No', value: 'no'}, {label: 'Si', value: 'si'}].map(opt => <button key={opt.value} onClick={() => onChange(question.id, opt.value)} className={`px-4 py-2 rounded-lg border font-medium text-sm transition-all ${value === opt.value ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-300 hover:bg-gray-50'}`}>{opt.label}</button>)}</div>;
    if (question.type === 'multi_choice') return (<div className="grid grid-cols-1 md:grid-cols-2 gap-3">{question.options?.map((opt: string) => { const isSelected = value === opt; return (<button key={opt} onClick={() => onChange(question.id, opt)} className={`p-3 rounded-lg border text-sm font-medium transition-all flex items-center gap-3 w-full text-left group ${isSelected ? 'bg-indigo-50 border-indigo-500 text-indigo-900 shadow-sm' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:border-gray-300'}`}><div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'border-indigo-600' : 'border-gray-300 group-hover:border-gray-400'}`}>{isSelected && <div className="w-2.5 h-2.5 rounded-full bg-indigo-600" />}</div><span className="leading-snug">{opt}</span></button>); })}</div>);
    if (question.type === 'multi_select') return (<div className="flex flex-col gap-2"><div className="grid grid-cols-1 md:grid-cols-2 gap-3">{question.options?.map((opt: string) => { const isSelected = Array.isArray(value) && value.includes(opt); const isDisabled = !isSelected && question.maxSelections && Array.isArray(value) && value.length >= question.maxSelections; return (<button key={opt} onClick={() => toggleMultiSelect(opt)} disabled={isDisabled} className={`p-3 rounded-lg border text-sm font-medium transition-all flex items-center gap-3 w-full text-left group ${isSelected ? 'bg-blue-50 border-blue-500 text-blue-900 shadow-sm' : isDisabled ? 'bg-slate-50 border-slate-100 text-slate-300 cursor-not-allowed' : 'bg-white text-gray-700 border-gray-200 hover:bg-gray-50 hover:border-gray-300'}`}><div className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'bg-blue-600 border-blue-600' : 'bg-white border-gray-300 group-hover:border-gray-400'}`}>{isSelected && <CheckCircle2 size={14} className="text-white"/>}</div><span className="leading-snug">{opt}</span></button>); })}</div></div>);
    if (question.type === 'text') return <TextAreaField name={question.id} value={value} onChange={handleChange} rows={2} placeholder={question.placeholder || ''} />;
    if (question.type === 'number') return <InputField name={question.id} value={value} onChange={handleChange} type="number" />;
    return null;
  };

  const showDetail = question.hasDetail && (Array.isArray(value) ? value.includes(question.detailTrigger) : value === question.detailTrigger);
  
  return (
    <div className="mb-4 p-4 rounded-lg border shadow-sm flex flex-col md:flex-row gap-6 transition-colors border-slate-200 bg-white">
      <div className="flex-1">
        <div className="mb-3">
          <div className="flex justify-between items-center mb-1"><div className="flex items-center gap-2"><label className="text-sm font-bold text-gray-900">{question.text_it}</label>{!hideExtras && <FlagControls />}{question.helpText && <button onClick={() => setShowHelp(!showHelp)} className="text-blue-500 hover:text-blue-700 transition-colors focus:outline-none ml-2"><HelpCircle size={16} /></button>}</div></div>
          {showHelp && <p className="text-xs text-blue-600 bg-blue-50 p-2 rounded mb-2">{question.helpText}</p>}
        </div>
        {renderMainContent()}
        {showDetail && <div className="mt-3 animate-fadeIn"><input type="text" placeholder={question.detailPlaceholder || "Specificare..."} value={detailValue || ''} onChange={handleDetailChange} className="w-full p-2 text-sm border border-orange-300 rounded bg-orange-50 focus:ring-2 focus:ring-orange-200 outline-none" /></div>}
      </div>
      {!hideExtras && (
        <div className="w-full md:w-1/3 border-t md:border-t-0 md:border-l border-slate-100 pt-4 md:pt-0 md:pl-4 flex flex-col"><label className="text-[10px] font-bold text-slate-400 uppercase mb-1 flex items-center gap-1"><MessageSquare size={10}/> Note</label><textarea value={noteValue || ''} onChange={handleNoteChange} placeholder="Note cliniche..." className="flex-1 w-full p-2 text-sm border border-slate-200 rounded bg-slate-50 focus:bg-white focus:ring-1 focus:ring-blue-300 outline-none resize-none min-h-[60px]" /></div>
      )}
    </div>
  );
});

// 2. Document Manager
const DocumentManager = memo(({ patientId, user }: any) => {
  const docs = [
    { id: '1', name: 'Risonanza_Magnetica.pdf', uploadedAt: new Date().toISOString(), type: 'application/pdf', size: 1024 }
  ];

  return (
    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
      <h3 className="font-bold text-slate-800 mb-4 flex items-center gap-2"><Paperclip size={20}/> Archivio Documenti</h3>
      <label className="border-2 border-dashed border-slate-300 rounded-xl p-8 flex flex-col items-center justify-center cursor-pointer hover:bg-slate-50 transition-all">
         <input type="file" multiple className="hidden" onChange={() => alert('Caricamento simulato. Funzione disponibile con Storage configurato.')} />
         <Upload size={32} className="text-slate-400 mb-2"/>
         <span className="text-sm font-bold text-slate-600">Carica documenti</span>
      </label>
      <div className="mt-6 space-y-3">
         {docs.map(doc => (
           <div key={doc.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg border border-slate-200 hover:bg-white transition-colors">
              <div className="flex items-center gap-3 overflow-hidden">
                 <div className="p-2 bg-white rounded border border-slate-200"><FileText size={20} className="text-blue-500"/></div>
                 <div className="min-w-0"><div className="font-bold text-sm text-slate-700 truncate">{doc.name}</div><div className="text-xs text-slate-400">{new Date(doc.uploadedAt).toLocaleDateString()}</div></div>
              </div>
              <div className="flex items-center gap-2">
                 <button className="p-2 text-slate-400 hover:text-blue-600"><Download size={18}/></button>
                 <button className="p-2 text-slate-400 hover:text-red-600"><Trash2 size={18}/></button>
              </div>
           </div>
         ))}
      </div>
    </div>
  );
});

// 3. ENHANCED CLINICAL DIARY & THERAPY SESSIONS (Unified)
const ClinicalDiary = memo(({ patientId, user, patientName }: any) => {
  const [entryType, setEntryType] = useState<'note' | 'session'>('note');
  const [notes, setNotes] = useState<any[]>([]);
  const [content, setContent] = useState('');
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  
  // Session specific state
  const [sessionData, setSessionData] = useState({
    date: new Date().toISOString().slice(0, 10),
    discipline: '',
    file: null as File | null
  });

  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if(!patientId || !user) return;
    const { getDiary } = getCollections();
    const q = query(getDiary(patientId), orderBy('createdAt', 'desc'));
    
    return onSnapshot(q, (snapshot) => {
      setNotes(snapshot.docs.map(d => ({ id: d.id, ...d.data() })));
    }, (err) => {
      console.error("Diary Error:", err);
      // Silent fail or alert for permission error
    });
  }, [patientId, user]);

  const addEntry = async () => {
    if (!content.trim()) return;
    if (entryType === 'session' && !sessionData.discipline) { alert("Seleziona il tipo di attività."); return; }

    setSubmitting(true);
    try {
      const { getDiary } = getCollections();
      await addDoc(getDiary(patientId), {
        type: entryType,
        content: content,
        createdAt: new Date().toISOString(),
        author: entryType === 'session' ? 'Operatore Clinico' : 'Segreteria/Admin',
        session: entryType === 'session' ? {
           date: sessionData.date,
           discipline: sessionData.discipline,
           fileName: sessionData.file ? sessionData.file.name : null
        } : null
      });
      
      // Reset
      setContent('');
      setSessionData({ date: new Date().toISOString().slice(0, 10), discipline: '', file: null });
      setEntryType('note'); // Reset default
    } catch (e: any) {
      alert("Errore salvataggio: " + e.message);
    } finally {
      setSubmitting(false);
    }
  };

  const deleteEntry = async (id: string) => {
    if (!window.confirm("Sei sicuro di voler eliminare questa voce?")) return;
    try {
      const { getDiary } = getCollections();
      await deleteDoc(doc(getDiary(patientId), id));
    } catch (e: any) {
      console.error(e);
      alert("Errore durante l'eliminazione: " + e.message);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setSessionData({ ...sessionData, file: e.target.files[0] });
    }
  };

  return (
    <div className="flex flex-col md:flex-row gap-6 h-[calc(100vh-200px)] min-h-[500px]">
      
      {/* INPUT COLUMN */}
      <div className="w-full md:w-1/3 flex flex-col gap-4">
        <div className="bg-white p-5 rounded-xl shadow-sm border border-slate-200 flex-1 flex flex-col">
          <h3 className="font-bold text-slate-700 mb-4 flex items-center gap-2"><BookOpen size={20}/> Nuovo Inserimento</h3>
          
          {/* Toggle Type */}
          <div className="flex bg-slate-100 p-1 rounded-lg mb-4">
             <button onClick={() => setEntryType('note')} className={`flex-1 py-2 text-sm font-bold rounded-md transition-all flex items-center justify-center gap-2 ${entryType === 'note' ? 'bg-white shadow-sm text-slate-800' : 'text-slate-400 hover:text-slate-600'}`}>
                <MessageSquare size={16}/> Nota Semplice
             </button>
             <button onClick={() => setEntryType('session')} className={`flex-1 py-2 text-sm font-bold rounded-md transition-all flex items-center justify-center gap-2 ${entryType === 'session' ? 'bg-white shadow-sm text-blue-600' : 'text-slate-400 hover:text-slate-600'}`}>
                <Dumbbell size={16}/> Sessione/Esame
             </button>
          </div>

          {/* Dynamic Form */}
          <div className="space-y-4 flex-1">
             {entryType === 'session' && (
               <div className="animate-fadeIn space-y-3 p-3 bg-blue-50 rounded-xl border border-blue-100">
                 <div>
                   <label className="text-xs font-bold text-blue-800 uppercase mb-1 block">Attività / Macchina</label>
                   <select value={sessionData.discipline} onChange={(e) => setSessionData({...sessionData, discipline: e.target.value})} className="w-full p-2 rounded border border-blue-200 text-sm focus:ring-2 focus:ring-blue-400 outline-none">
                      <option value="">Seleziona...</option>
                      {DISCIPLINES_OPT.map(d => <option key={d} value={d}>{d}</option>)}
                   </select>
                 </div>
                 <div>
                   <label className="text-xs font-bold text-blue-800 uppercase mb-1 block">Report / Esito (PDF/Img)</label>
                   <div className="flex gap-2 items-center">
                      <label className="flex-1 cursor-pointer bg-white border border-blue-200 text-blue-600 px-3 py-2 rounded text-xs font-bold flex items-center justify-center gap-2 hover:bg-blue-50 transition-colors truncate">
                         <Upload size={14}/> {sessionData.file ? sessionData.file.name : "Carica Report Macchina"}
                         <input type="file" className="hidden" onChange={handleFileSelect} accept=".pdf,image/*"/>
                      </label>
                      {sessionData.file && <button onClick={() => setSessionData({...sessionData, file: null})} className="text-red-500 p-1 hover:bg-white rounded"><X size={16}/></button>}
                   </div>
                 </div>
               </div>
             )}

             <textarea 
                className={`w-full p-4 border rounded-lg resize-none focus:ring-2 outline-none text-sm leading-relaxed min-h-[150px] ${entryType === 'session' ? 'border-blue-200 focus:ring-blue-500' : 'border-slate-200 focus:ring-slate-400'}`}
                placeholder={entryType === 'note' ? "Appunti veloci, telefonate, messaggi per i colleghi..." : "Descrivi la sessione, parametri impostati, osservazioni sull'andamento del cammino..."}
                value={content}
                onChange={(e) => setContent(e.target.value)}
             />
          </div>

          <div className="mt-4 flex justify-end">
            <button 
              onClick={addEntry} 
              disabled={submitting || !content.trim()}
              className={`px-6 py-3 rounded-lg font-bold text-white flex items-center gap-2 transition-all shadow-md ${entryType === 'session' ? 'bg-blue-600 hover:bg-blue-700' : 'bg-slate-600 hover:bg-slate-700'}`}
            >
              <Send size={16}/> {submitting ? 'Salvataggio...' : entryType === 'session' ? 'Registra Sessione' : 'Salva Nota'}
            </button>
          </div>
        </div>
      </div>

      {/* TIMELINE LIST */}
      <div className="flex-1 bg-slate-50 border border-slate-200 rounded-xl p-6 overflow-y-auto relative">
        <div className="flex justify-between items-center mb-6">
           <h3 className="font-bold text-slate-700 flex items-center gap-2"><Clock size={20}/> Timeline Paziente</h3>
           <button 
             onClick={() => setPdfModalOpen(true)}
             className="text-slate-500 hover:text-blue-600 flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 bg-white shadow-sm text-sm font-bold"
           >
             <Printer size={16}/> Stampa Diario
           </button>
        </div>

        <div className="space-y-8 relative before:absolute before:left-[19px] before:top-2 before:bottom-0 before:w-0.5 before:bg-slate-200">
          
          {notes.map(note => {
            const isSession = note.type === 'session';
            return (
              <div key={note.id} className="relative pl-10 animate-fadeIn group">
                {/* Timeline Icon */}
                <div className={`absolute left-0 top-1 w-10 h-10 rounded-full flex items-center justify-center shadow-sm z-10 border-4 border-slate-50 ${isSession ? 'bg-blue-600 text-white' : 'bg-white text-slate-400 border-slate-200'}`}>
                  {isSession ? <Activity size={18}/> : <MessageSquare size={16}/>}
                </div>

                {/* Content Card */}
                <div className={`p-5 rounded-xl border shadow-sm relative transition-all hover:shadow-md ${isSession ? 'bg-white border-blue-100' : 'bg-white border-slate-200'}`}>
                  
                  {/* Header */}
                  <div className="flex justify-between items-start mb-3 border-b border-slate-100 pb-2">
                    <div>
                      {isSession ? (
                         <div className="flex items-center gap-2 mb-1">
                            <span className="bg-blue-100 text-blue-700 px-2 py-0.5 rounded text-xs font-bold uppercase tracking-wide">{note.session?.discipline || 'Sessione'}</span>
                            {note.session?.fileName && <span className="flex items-center gap-1 text-xs font-bold text-slate-500"><Paperclip size={12}/> Allegato</span>}
                         </div>
                      ) : (
                         <span className="text-xs font-bold text-slate-400 uppercase tracking-wide mb-1 block">Nota Generale</span>
                      )}
                      <div className="text-xs text-slate-400 font-medium">
                        {new Date(note.createdAt).toLocaleDateString()} alle {new Date(note.createdAt).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})} • {note.author}
                      </div>
                    </div>
                    <button 
                      onClick={() => deleteEntry(note.id)}
                      className="text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Elimina voce"
                    >
                      <Trash2 size={16}/>
                    </button>
                  </div>

                  {/* Body */}
                  <p className={`text-sm whitespace-pre-wrap leading-relaxed ${isSession ? 'text-slate-700' : 'text-slate-600 italic'}`}>
                    {note.content}
                  </p>

                  {/* Attachment Preview (Mock) */}
                  {isSession && note.session?.fileName && (
                    <div className="mt-4 flex items-center gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200 w-fit">
                       <div className="bg-red-100 text-red-600 p-2 rounded"><FileText size={20}/></div>
                       <div>
                          <div className="text-xs font-bold text-slate-500">Report Macchina</div>
                          <div className="text-sm font-bold text-blue-600 underline cursor-pointer hover:text-blue-800">{note.session.fileName}</div>
                       </div>
                    </div>
                  )}

                  {/* Arrow Indicator */}
                  <div className={`absolute -left-2 top-4 w-2 h-2 bg-white border-t border-l transform -rotate-45 ${isSession ? 'border-blue-100' : 'border-slate-200'}`}></div>
                </div>
              </div>
            );
          })}

          {notes.length === 0 && (
            <div className="text-center py-10 text-slate-400">
              <p>Nessuna attività registrata.</p>
              <p className="text-xs mt-1">Usa il pannello a sinistra per iniziare.</p>
            </div>
          )}
        </div>
      </div>
      
      {/* PDF Export Modal */}
      {pdfModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-2xl max-w-sm w-full p-6 animate-fadeIn">
            <h3 className="text-xl font-bold mb-4 text-slate-800 flex items-center gap-2"><Printer/> Stampa Diario</h3>
            <p className="text-sm text-slate-500 mb-6">Seleziona cosa includere nel report PDF:</p>
            
            <div className="space-y-3">
               <button onClick={() => { generateDiaryPDF(patientName, notes, 'all'); setPdfModalOpen(false); }} className="w-full p-3 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold rounded-lg flex items-center gap-3 transition-colors border border-blue-200">
                 <ClipboardList size={18}/> Tutto il Diario
               </button>
               <button onClick={() => { generateDiaryPDF(patientName, notes, 'session'); setPdfModalOpen(false); }} className="w-full p-3 bg-white hover:bg-slate-50 text-slate-700 font-medium rounded-lg flex items-center gap-3 transition-colors border border-slate-200">
                 <Dumbbell size={18}/> Solo Sessioni Terapeutiche
               </button>
               <button onClick={() => { generateDiaryPDF(patientName, notes, 'note'); setPdfModalOpen(false); }} className="w-full p-3 bg-white hover:bg-slate-50 text-slate-700 font-medium rounded-lg flex items-center gap-3 transition-colors border border-slate-200">
                 <MessageSquare size={18}/> Solo Note Cliniche
               </button>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex justify-end">
              <button onClick={() => setPdfModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-sm font-medium">Annulla</button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
});

// 4. Anagrafica Editor
const AnagraficaEditorView = memo(({ anagraficaData, handleAnagraficaChange }: any) => {
  const [open, setOpen] = useState<any>({ '1': true, '2': true, '3': true, '4': true, '5': true });
  const toggle = useCallback((id: string) => setOpen((p: any) => ({ ...p, [id]: !p[id] })), []);
  return (
    <div className="space-y-6">
      <Section title="1. Dati Identificativi" icon={User} isOpen={open['1']} onToggle={() => toggle('1')} color="blue">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <InputField label="Nome" name="nome" value={anagraficaData.nome} onChange={handleAnagraficaChange} required />
          <InputField label="Cognome" name="cognome" value={anagraficaData.cognome} onChange={handleAnagraficaChange} required />
          <InputField label="CF (Obbligatorio)" name="cf" value={anagraficaData.cf} onChange={handleAnagraficaChange} />
          <InputField label="Data Nascita" name="dataNascita" type="date" value={anagraficaData.dataNascita} onChange={handleAnagraficaChange} />
          <InputField label="Luogo di Nascita" name="luogoNascita" value={anagraficaData.luogoNascita} onChange={handleAnagraficaChange} />
          <InputField label="Professione" name="professione" value={anagraficaData.professione} onChange={handleAnagraficaChange} />
          <SelectField label="Sesso" name="sesso" value={anagraficaData.sesso} onChange={handleAnagraficaChange} options={['Uomo', 'Donna', 'Altro']} />
        </div>
      </Section>
      <Section title="2. Contatti & Residenza" icon={MapPin} isOpen={open['2']} onToggle={() => toggle('2')} color="green"><div className="grid grid-cols-1 md:grid-cols-2 gap-6"><InputField label="Indirizzo" name="indirizzo" value={anagraficaData.indirizzo} onChange={handleAnagraficaChange} /><div className="grid grid-cols-2 gap-4"><InputField label="CAP" name="cap" value={anagraficaData.cap} onChange={handleAnagraficaChange} /><InputField label="Città" name="citta" value={anagraficaData.citta} onChange={handleAnagraficaChange} /></div><InputField label="Telefono Fisso" name="telefonoFisso" value={anagraficaData.telefonoFisso} onChange={handleAnagraficaChange} type="tel" /><InputField label="Cellulare" name="cellulare" value={anagraficaData.cellulare} onChange={handleAnagraficaChange} type="tel" /><div className="md:col-span-2"><InputField label="Email" name="email" value={anagraficaData.email} onChange={handleAnagraficaChange} type="email" /></div></div></Section>
      <Section title="3. Medici di Riferimento" icon={BriefcaseMedical} isOpen={open['3']} onToggle={() => toggle('3')} color="teal"><div className="grid grid-cols-1 md:grid-cols-3 gap-6"><InputField label="Neurologo" name="neurologo" value={anagraficaData.neurologo} onChange={handleAnagraficaChange} /><InputField label="Fisiatra" name="fisiatra" value={anagraficaData.fisiatra} onChange={handleAnagraficaChange} /><InputField label="Curante" name="curante" value={anagraficaData.curante} onChange={handleAnagraficaChange} /></div></Section>
      <Section title="4. Caregiver e Emergenze" icon={Users} isOpen={open['4']} onToggle={() => toggle('4')} color="yellow"><div className="grid grid-cols-1 md:grid-cols-2 gap-6"><InputField label="Nome Caregiver" name="caregiverNome" value={anagraficaData.caregiverNome} onChange={handleAnagraficaChange} /><InputField label="Tel Caregiver" name="caregiverTel" value={anagraficaData.caregiverTel} onChange={handleAnagraficaChange} type="tel" /><InputField label="Email Caregiver" name="caregiverEmail" value={anagraficaData.caregiverEmail} onChange={handleAnagraficaChange} type="email" /><div className="border-t border-yellow-200 pt-4 mt-2 md:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-6"><InputField label="Contatto Emergenza" name="contattoEmergenza" value={anagraficaData.contattoEmergenza} onChange={handleAnagraficaChange} /><InputField label="Tel Emergenza" name="telEmergenza" value={anagraficaData.telEmergenza} onChange={handleAnagraficaChange} type="tel" /></div></div></Section>
    </div>
  );
});

// 5. Pre-Colloquio Registry
const PreColloquioRegistry = memo(({ anagraficaData, onChange }: any) => {
  return (
    <div className="bg-white border border-emerald-100 rounded-xl shadow-sm mb-6 overflow-hidden">
      <div className="bg-emerald-50 p-4 border-b border-emerald-100 flex items-center justify-between">
        <h3 className="font-bold text-emerald-900 flex items-center gap-2"><User size={20}/> Anagrafica Rapida</h3>
      </div>
      <div className="p-6 grid grid-cols-1 gap-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <InputField label="Nome" name="nome" value={anagraficaData.nome} onChange={onChange} required placeholder="Es. Mario"/>
          <InputField label="Cognome" name="cognome" value={anagraficaData.cognome} onChange={onChange} required placeholder="Es. Rossi"/>
          <InputField label="Codice Fiscale" name="cf" value={anagraficaData.cf} onChange={onChange} required placeholder="AAAAAA00A00A000A"/>
          <InputField label="Data Nascita" name="dataNascita" value={anagraficaData.dataNascita} onChange={onChange} type="date"/>
        </div>
      </div>
    </div>
  );
});

// 6. Therapy Manager
const ParkinsonTherapyManager = memo(({ data, onChange }: any) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filteredDrugs, setFilteredDrugs] = useState<string[]>([]);
  const selectedTherapies = data.terapiaParkinsonStrutturata || [];
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardDrug, setWizardDrug] = useState<string | null>(null);
  const [wizardDoses, setWizardDoses] = useState(3);

  useEffect(() => { if (searchTerm.length > 1) { setFilteredDrugs(PARKINSON_DRUGS_DB.filter(d => d.toLowerCase().includes(searchTerm.toLowerCase()))); } else { setFilteredDrugs([]); } }, [searchTerm]);
  
  const startWizard = (drugName: string) => { setWizardDrug(drugName); setWizardOpen(true); setSearchTerm(''); setFilteredDrugs([]); };
  const confirmWizard = () => {
    const newSchedule = Array.from({length: wizardDoses}, (_, i) => ({ id: Date.now() + i, time: '', dose: '' }));
    const newT = { id: Date.now(), farmaco: wizardDrug, schedule: newSchedule, note: '' };
    onChange({ target: { name: 'terapiaParkinsonStrutturata', value: [...selectedTherapies, newT] } });
    setWizardOpen(false); setWizardDrug(null);
  };
  const removeDrug = useCallback((id: any) => onChange({ target: { name: 'terapiaParkinsonStrutturata', value: selectedTherapies.filter((t: any) => t.id !== id) } }), [onChange, selectedTherapies]);
  const updateDrug = useCallback((id: any, field: string, value: any) => onChange({ target: { name: 'terapiaParkinsonStrutturata', value: selectedTherapies.map((t: any) => t.id === id ? { ...t, [field]: value } : t) } }), [onChange, selectedTherapies]);
  const manageSchedule = useCallback((tId: any, action: string, payload: any = null) => { const updated = selectedTherapies.map((t: any) => { if (t.id !== tId) return t; const sched = t.schedule || []; if (action === 'add') return { ...t, schedule: [...sched, { id: Date.now(), time: '', dose: '' }] }; if (action === 'remove') return { ...t, schedule: sched.filter((s: any) => s.id !== payload) }; if (action === 'update') return { ...t, schedule: sched.map((s: any) => s.id === payload.id ? { ...s, [payload.field]: payload.value } : s) }; return t; }); onChange({ target: { name: 'terapiaParkinsonStrutturata', value: updated } }); }, [onChange, selectedTherapies]);
  
  return (
    <div className="space-y-4 w-full">
      <label className="text-xs font-bold text-teal-700 uppercase flex items-center gap-2"><Pill size={16}/> Aggiungi Farmaco Parkinson</label>
      <div className="relative">
        <div className="flex items-center border border-teal-300 rounded-lg bg-teal-50/30 overflow-hidden"><Search size={18} className="ml-3 text-teal-600" /><input type="text" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Cerca farmaco..." className="w-full p-3 bg-transparent outline-none text-sm" />{searchTerm && <button onClick={() => setSearchTerm('')} className="mr-3 text-gray-400"><X size={18}/></button>}</div>
        {filteredDrugs.length > 0 && (<div className="absolute z-50 w-full mt-1 bg-white border rounded-lg shadow-xl max-h-60 overflow-y-auto">{filteredDrugs.map((d, i) => <button key={i} onClick={() => startWizard(d)} className="w-full text-left px-4 py-3 text-sm hover:bg-teal-50 border-b">{d}</button>)}</div>)}
      </div>
      {wizardOpen && (<div className="p-4 bg-teal-50 border border-teal-200 rounded-xl animate-fadeIn"><h4 className="font-bold text-teal-800 mb-2">Configura {wizardDrug}</h4><div className="flex items-end gap-4"><div className="flex-1"><label className="text-xs font-bold text-teal-600 uppercase">Somministrazioni al giorno</label><input type="number" value={wizardDoses} onChange={e => setWizardDoses(parseInt(e.target.value) || 1)} className="w-full p-2 border rounded mt-1" min="1" max="12"/></div><button onClick={confirmWizard} className="bg-teal-600 text-white px-4 py-2 rounded-lg font-bold text-sm h-10 hover:bg-teal-700 flex items-center gap-2"><Hash size={16}/> Genera Schema</button><button onClick={() => setWizardOpen(false)} className="text-gray-400 hover:text-gray-600 h-10 px-2"><X size={20}/></button></div></div>)}
      <div className="space-y-4 mt-4">{selectedTherapies.map((t: any) => (<div key={t.id} className="bg-white border border-teal-200 rounded-xl shadow-sm overflow-hidden"><div className="flex justify-between items-center p-3 bg-teal-50 border-b border-teal-100"><h4 className="font-bold text-teal-800 text-sm flex gap-2"><Pill size={14}/> {t.farmaco}</h4><button onClick={() => removeDrug(t.id)} className="text-gray-400 hover:text-red-500"><Trash2 size={16}/></button></div><div className="p-4 space-y-4"><div><label className="text-[10px] font-bold text-gray-400 uppercase">Schema (Orario - Dose)</label><div className="space-y-2 mt-1">{(t.schedule || []).map((s: any) => (<div key={s.id} className="flex gap-2 items-center"><div className="relative w-24"><Clock size={12} className="absolute left-2 top-2 text-gray-400"/><input type="text" placeholder="Ora" value={s.time} onChange={e => manageSchedule(t.id, 'update', {id: s.id, field: 'time', value: e.target.value})} className="w-full p-1 pl-6 border rounded text-sm"/></div><input type="text" placeholder="Q.tà/Dose" value={s.dose} onChange={e => manageSchedule(t.id, 'update', {id: s.id, field: 'dose', value: e.target.value})} className="flex-1 p-1 border rounded text-sm"/><button onClick={() => manageSchedule(t.id, 'remove', s.id)} className="text-gray-300 hover:text-red-500"><X size={16}/></button></div>))}</div><button onClick={() => manageSchedule(t.id, 'add')} className="mt-2 flex items-center gap-1 text-xs text-teal-600 font-bold"><PlusCircle size={14}/> Aggiungi Orario</button></div><div><label className="text-[10px] font-bold text-gray-400 uppercase">Note</label><input type="text" placeholder="Es. Lontano dai pasti" value={t.note} onChange={e => updateDrug(t.id, 'note', e.target.value)} className="w-full p-2 border rounded text-sm"/></div></div></div>))}</div>
    </div>
  );
});

// 7. Unified Clinical Editor
const UnifiedClinicalEditor = memo(({ data, onChange, onResponseChange, onFlagChange, anagrafica, sectionFilter, hideExtras }: any) => {
  const [open, setOpen] = useState<any>(() => { const initialState: any = { biometrics: true }; Object.keys(SECTIONS_CONFIG).forEach(k => initialState[k] = true); return initialState; });
  const [filterCritical, setFilterCritical] = useState(false);
  const [aiReport, setAiReport] = useState<string | null>(null);
  const [loadingAI, setLoadingAI] = useState(false);

  const toggle = useCallback((k: string) => setOpen((p: any) => ({...p, [k]: !p[k]})), []);
  
  const questionsBySection = useMemo(() => { const grouped: any = {}; QUESTION_BANK.forEach(q => { if (!grouped[q.section]) grouped[q.section] = []; grouped[q.section].push(q); }); return grouped; }, []);
  const getQuestionsBySection = useCallback((sectionKey: string) => { let questions = questionsBySection[sectionKey] || []; if (questions.length > 0) { questions = questions.filter((q: any) => q.showInAnamnesis); if (filterCritical) { questions = questions.filter((q: any) => { const flag = data.flags?.[q.id]; return flag === 'orange' || flag === 'red'; }); } } return questions; }, [filterCritical, data.flags, questionsBySection]);
  
  const renderSection = (sectionKey: string) => { 
    if (sectionFilter && !sectionFilter.includes(sectionKey)) return null;
    const config = SECTIONS_CONFIG[sectionKey]; if (!config) return null;
    const questions = getQuestionsBySection(sectionKey); if (filterCritical && questions.length === 0) return null;
    return ( 
      <Section title={config.title} icon={config.icon} color={config.color} isOpen={open[sectionKey]} onToggle={() => toggle(sectionKey)}>
        <div className="space-y-4">{questions.map((q: any) => { 
            // Dependency check logic could go here if needed
            return <QuestionRenderer key={q.id} question={q} value={data.responses?.[q.id]} noteValue={data.responses?.[q.id + '_note']} detailValue={data.responses?.[q.id + '_detail']} flagValue={data.flags?.[q.id]} onChange={onResponseChange} onFlagChange={onFlagChange} hideExtras={hideExtras} />; 
        })}</div>
      </Section>
    ); 
  };

  const handleAIAnalysis = async () => {
    setLoadingAI(true);
    setAiReport(null);
    const report = await callGeminiAnalysis(data, anagrafica);
    setAiReport(report);
    setLoadingAI(false);
  };

  const PatientSummaryView = () => (
    <div className="bg-slate-800 text-white p-4 rounded-xl mb-6 shadow-md flex justify-between items-center">
       <div className="flex items-center gap-4">
         <div className="bg-white/10 p-3 rounded-xl flex flex-col items-center justify-center min-w-[80px]">
            <span className="text-[10px] uppercase text-slate-400 font-bold">ID Univoco</span>
            <span className="text-xl font-mono font-bold text-white tracking-widest">{anagrafica.uniqueCode || '---'}</span>
         </div>
         <div>
            <h3 className="font-bold text-sm uppercase tracking-wider text-blue-200">Visita Corrente</h3>
            <div className="text-lg font-bold flex items-center gap-2">{data.visitLabel || 'T0'} <span className="text-xs font-normal opacity-70 bg-white/10 px-2 py-0.5 rounded">{data.visitDate ? new Date(data.visitDate).toLocaleDateString() : new Date().toLocaleDateString()}</span></div>
         </div>
       </div>
    </div>
  );

  return (
    <div className="space-y-6">
       {!sectionFilter && !filterCritical && <PatientSummaryView />}
       
       {!sectionFilter && (
         <div className="sticky top-20 z-20 bg-white/90 backdrop-blur p-3 rounded-xl shadow-sm border border-slate-200 flex justify-between items-center mb-6">
           <h3 className="font-bold text-slate-700 flex items-center gap-2"><Activity className="text-blue-600"/> Cartella Clinica</h3>
           <div className="flex gap-2">
             <button onClick={() => generateClinicalPDF(anagrafica, data)} className="px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all bg-white border border-slate-300 text-slate-700 hover:bg-slate-50">
                <FileDown size={18}/> PDF
             </button>
             <button onClick={handleAIAnalysis} disabled={loadingAI} className="px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all bg-indigo-600 text-white hover:bg-indigo-700 shadow-md">
                {loadingAI ? <Loader2 className="animate-spin" size={18}/> : <Sparkles size={18}/>}
                {loadingAI ? 'Analisi in corso...' : 'Analisi AI'}
             </button>
             <button onClick={() => setFilterCritical(!filterCritical)} className={`px-4 py-2 rounded-lg font-bold text-sm flex items-center gap-2 transition-all ${filterCritical ? 'bg-red-600 text-white shadow-lg scale-105' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
               {filterCritical ? <X size={18}/> : <AlertOctagon size={18}/>}
               {filterCritical ? 'Mostra Tutto' : 'Vedi Solo Criticità'}
             </button>
           </div>
         </div>
       )}

       {aiReport && (
         <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-6 mb-6 animate-fadeIn shadow-sm">
            <div className="flex justify-between items-start mb-4">
               <h3 className="text-lg font-bold text-indigo-900 flex items-center gap-2"><Sparkles className="text-indigo-600"/> Analisi Assistente AI</h3>
               <button onClick={() => setAiReport(null)} className="text-indigo-400 hover:text-indigo-600"><X size={20}/></button>
            </div>
            <div className="prose prose-sm max-w-none text-indigo-800 leading-relaxed markdown-prose">
               {/* Simple markdown rendering simulation */}
               {aiReport.split('\n').map((line, i) => (
                 <p key={i} className={line.startsWith('-') || line.startsWith('*') ? 'pl-4' : ''}>
                   {line.replace(/^[-*]\s/, '• ')}
                 </p>
               ))}
            </div>
         </div>
       )}

       {!sectionFilter && !filterCritical && (<><Section title="Dati Biometrici" icon={Thermometer} isOpen={open.biometrics} onToggle={() => toggle('biometrics')} color="blue"><div className="grid grid-cols-1 md:grid-cols-2 gap-4"><InputField label="Altezza (cm)" name="altezza" value={data.altezza} onChange={onChange} type="number"/><InputField label="Peso (kg)" name="peso" value={data.peso} onChange={onChange} type="number"/></div></Section></>)}
       {renderSection('pre_colloquio')}
       {renderSection('history')}
       {renderSection('lifestyle')}
       {renderSection('clin_motor')}
       {renderSection('clin_autonomy')}
       {renderSection('clin_neuro')}
       {renderSection('clin_complications')}
       {renderSection('clin_therapy_goals')}
       {!sectionFilter && !filterCritical && (<><Section title="9. Terapie Farmacologiche (Dettaglio)" icon={Pill} isOpen={open.therapy} onToggle={() => toggle('therapy')} color="indigo"><ParkinsonTherapyManager data={data} onChange={onChange} /></Section></>)}
    </div>
  );
});

// --- NEW LAYOUT COMPONENTS (from 3.0.txt) ---
const LandingPage = ({ onDoctorEnter, onPatientEnter }: { onDoctorEnter: () => void, onPatientEnter: () => void }) => (
  <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
    <div className="w-24 h-24 bg-blue-600 rounded-2xl flex items-center justify-center shadow-xl mb-8 rotate-3 transition-transform hover:rotate-0">
      <Brain size={48} className="text-white"/>
    </div>
    <h1 className="text-4xl font-extrabold text-slate-900 tracking-tight mb-2">ParkyMed</h1>
    <p className="text-slate-500 mb-12 max-w-md">Piattaforma avanzata per la gestione clinica e il monitoraggio del Parkinson.</p>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-2xl">
      <button onClick={onDoctorEnter} className="bg-white border border-slate-200 p-8 rounded-2xl shadow-sm hover:shadow-xl hover:scale-105 transition-all text-left group">
         <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-full flex items-center justify-center mb-4 group-hover:bg-blue-600 group-hover:text-white transition-colors"><BriefcaseMedical size={24}/></div>
         <h3 className="text-xl font-bold text-slate-800 mb-2">Accesso Medici</h3>
         <p className="text-sm text-slate-500">Gestione cartelle cliniche, terapie e monitoraggio completo.</p>
      </button>
      <button onClick={onPatientEnter} className="bg-emerald-50 border border-emerald-200 p-8 rounded-2xl shadow-sm hover:shadow-xl hover:scale-105 transition-all text-left group">
         <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mb-4 group-hover:bg-emerald-600 group-hover:text-white transition-colors"><User size={24}/></div>
         <h3 className="text-xl font-bold text-emerald-900 mb-2">Sei un Paziente?</h3>
         <p className="text-sm text-emerald-700">Compila il modulo di pre-colloquio in autonomia.</p>
      </button>
    </div>
    <div className="mt-16 text-xs text-slate-400">v{APP_VERSION} • CasaParky</div>
  </div>
);

// Componente DoctorLoginModal rimosso

const ConfirmationModal = ({ config, onCancel }: { config: any, onCancel: () => void }) => {
  if (!config.isOpen) return null;
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4 backdrop-blur-sm">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full p-6 animate-fadeIn">
        <h3 className="text-xl font-bold mb-2 text-slate-800">{config.title}</h3>
        <p className="text-slate-600 mb-6">{config.message}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-medium">Annulla</button>
          <button onClick={config.onConfirm} className="px-4 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-medium">Conferma</button>
        </div>
      </div>
    </div>
  );
};

// --- NEW COMPONENT: Configuration Help Modal ---
const ConfigHelpModal = ({ type }: { type: 'permission' | 'auth' }) => (
  <div className="fixed inset-0 bg-slate-900/90 flex items-center justify-center z-[100] p-6 backdrop-blur-sm">
    <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full overflow-hidden">
      <div className="bg-red-600 text-white p-6 flex items-center gap-4">
        <AlertTriangle size={40} className="shrink-0"/>
        <div>
          <h2 className="text-2xl font-bold">Configurazione Richiesta</h2>
          <p className="opacity-90">L'app non riesce a connettersi al database.</p>
        </div>
      </div>
      
      <div className="p-8 space-y-6">
        {type === 'permission' && (
          <>
            <div>
              <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2 mb-2">
                <Settings className="text-slate-500"/> Problema: Regole di Sicurezza
              </h3>
              <p className="text-slate-600 mb-4">
                Firebase sta bloccando l'accesso perché le regole di default sono troppo restrittive ("locked mode").
              </p>
            </div>
            
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-xs font-bold uppercase text-slate-400">Soluzione: Copia questo codice</span>
              </div>
              <pre className="bg-slate-900 text-green-400 p-4 rounded-lg text-sm font-mono overflow-x-auto">
{`rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if request.auth != null;
    }
  }
}`}
              </pre>
            </div>

            <div className="text-sm text-slate-500">
              <ol className="list-decimal pl-5 space-y-1">
                <li>Vai sulla <a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer" className="text-blue-600 underline">Console Firebase</a>.</li>
                <li>Clicca su <strong>Firestore Database</strong> nel menu a sinistra.</li>
                <li>Vai nella scheda <strong>Regole (Rules)</strong>.</li>
                <li>Incolla il codice qui sopra e clicca <strong>Pubblica</strong>.</li>
              </ol>
            </div>
          </>
        )}

        {type === 'auth' && (
          <>
             <div>
              <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2 mb-2">
                <Key className="text-slate-500"/> Problema: Autenticazione Anonima
              </h3>
              <p className="text-slate-600 mb-4">
                L'app richiede l'accesso anonimo per funzionare, ma non è abilitato nel tuo progetto.
              </p>
            </div>
            <div className="text-sm text-slate-500 bg-yellow-50 p-4 rounded-xl border border-yellow-200">
              <ol className="list-decimal pl-5 space-y-2">
                <li>Vai sulla <a href="https://console.firebase.google.com/" target="_blank" rel="noreferrer" className="text-blue-600 underline">Console Firebase</a>.</li>
                <li>Clicca su <strong>Authentication</strong> &rarr; <strong>Sign-in method</strong>.</li>
                <li>Cerca <strong>Anonimo (Anonymous)</strong> nella lista.</li>
                <li>Clicca sull'icona matita, abilitalo e salva.</li>
              </ol>
            </div>
          </>
        )}

        <div className="pt-4 flex justify-end">
          <button onClick={() => window.location.reload()} className="bg-slate-900 text-white px-6 py-3 rounded-xl font-bold hover:bg-slate-700 transition-all">
            Ho fatto, Riprova
          </button>
        </div>
      </div>
    </div>
  </div>
);

/**
 * MAIN APP HOOK & LOGIC
 */
const usePatientData = () => {
  const [patientsList, setPatientsList] = useState<any[]>([]);
  const [currentPatientId, setCurrentPatientId] = useState<string | null>(null);
  const [anagraficaData, setAnagraficaData] = useState<any>({});
  const [clinicalData, setClinicalData] = useState<any>({});
  const [saving, setSaving] = useState(false);
  const [view, setView] = useState('landing');
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [configError, setConfigError] = useState<'permission' | 'auth' | null>(null);

  useEffect(() => {
    const initAuth = async () => { 
       try {
         // In produzione usiamo SEMPRE l'autenticazione anonima come base
         await signInAnonymously(auth); 
       } catch (err: any) {
         console.error("Auth Error:", err);
         if(err.code === 'auth/admin-restricted-operation' || err.code === 'auth/operation-not-allowed') {
            setConfigError('auth');
         }
       }
    };
    initAuth();
    return onAuthStateChanged(auth, setUser);
  }, []);

  useEffect(() => {
    if (!user) return;
    const { patients } = getCollections();
    
    // Safety check for permissions error
    const unsubscribe = onSnapshot(patients, 
      (snapshot) => {
        const list = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        setPatientsList(list);
        setConfigError(null);
      }, 
      (err) => {
        console.error("Firestore Error:", err);
        if (err.code === 'permission-denied') {
           setConfigError('permission');
        }
      }
    );
    return () => unsubscribe();
  }, [user]);

  useEffect(() => {
    if (currentPatientId) {
      const p = patientsList.find((p) => p.id === currentPatientId);
      if (p) {
        setAnagraficaData(p.anagrafica || {});
        setClinicalData(p.clinicalCurrent || {});
      }
    }
  }, [currentPatientId, patientsList]);

  const handleSave = useCallback(async () => {
    if (!currentPatientId) return;
    setSaving(true);
    try {
      const { patients } = getCollections();
      await setDoc(doc(patients, currentPatientId), {
        id: currentPatientId, 
        anagrafica: anagraficaData, 
        clinicalCurrent: clinicalData,
        lastUpdate: new Date().toISOString()
      }, { merge: true });
      // Pausa minima per feedback visivo all'utente
      await new Promise(r => setTimeout(r, 600));
    } catch (e: any) {
      if (e.code === 'permission-denied') setConfigError('permission');
      else alert("Errore Salvataggio: " + e.message);
    }
    setSaving(false);
  }, [currentPatientId, anagraficaData, clinicalData]);

  const handleAddPatient = useCallback(async () => { 
      const newId = Date.now().toString(); 
      const uniqueCode = generateUniqueCode(); 
      const { patients } = getCollections();
      
      try {
        await setDoc(doc(patients, newId), { 
            id: newId, 
            anagrafica: { nome: 'Nuovo', cognome: 'Paziente', uniqueCode: uniqueCode }, 
            clinicalCurrent: { visitLabel: 'T0', visitDate: new Date().toISOString(), diaryEntries: [] }, 
            patientStatus: 'active',
            lastUpdate: new Date().toISOString()
        }); 
        setCurrentPatientId(newId); 
        setView('patient'); 
      } catch (e: any) {
        if (e.code === 'permission-denied') setConfigError('permission');
        else alert("Errore Creazione: " + e.message);
      }
  }, []);

  const handleDeletePatient = useCallback(async (id: string) => { 
      try {
        const { patients } = getCollections();
        await deleteDoc(doc(patients, id)); 
      } catch (e:any) {
        if (e.code === 'permission-denied') setConfigError('permission');
      }
  }, []);

  const updatePatientStatus = useCallback(async (pid: string, status: string) => { 
      try {
        const { patients } = getCollections();
        await updateDoc(doc(patients, pid), { patientStatus: status, isFavorite: status === 'favorite' }); 
      } catch (e:any) {
        console.error(e); // Silent fail mostly for UI updates
      }
  }, []);

  const handleSmartAnagraficaChange = useCallback((e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    let val = value;
    if (name === 'cf') { val = val.toUpperCase(); } 
    setAnagraficaData((prev: any) => ({...prev, [name]: val}));
  }, []);

  const handleCreateFollowUp = useCallback(async () => { 
      if (!currentPatientId) return;
      let nextIndex = 1;
      const currentLabel = clinicalData.visitLabel || '';
      const match = currentLabel.match(/(\d+)/);
      if (match) { nextIndex = parseInt(match[1], 10) + 1; }
      const newVisitLabel = `T${nextIndex}`;
      
      const newData = { ...clinicalData, visitLabel: newVisitLabel, visitDate: new Date().toISOString(), responses: {} }; 
      setClinicalData(newData);
      
      const { patients } = getCollections();
      await setDoc(doc(patients, currentPatientId), {
         clinicalCurrent: newData,
         lastUpdate: new Date().toISOString()
      }, { merge: true });
      return newVisitLabel;
  }, [clinicalData, currentPatientId]);

  const handleClinicalChange = useCallback((e: any) => setClinicalData((prev: any) => ({...prev, [e.target.name]: e.target.value})), []);
  const handleResponseChange = useCallback((id: string, val: any) => setClinicalData((p: any) => ({...p, responses: {...p.responses, [id]: val}})), []);
  const handleFlagChange = useCallback((id: string, val: string | null) => setClinicalData((p: any) => ({...p, flags: {...p.flags, [id]: val}})), []);

  return { view, setView, patientsList, saving, currentPatientId, setCurrentPatientId, anagraficaData, clinicalData, handleSave, handleAddPatient, handleDeletePatient, handleCreateFollowUp, updatePatientStatus, handleSmartAnagraficaChange, handleClinicalChange, handleResponseChange, handleFlagChange, user, configError };
};

/**
 * MAIN COMPONENT
 */
export default function App() {
  const { view, setView, patientsList, saving, currentPatientId, setCurrentPatientId, anagraficaData, clinicalData, handleSave, handleAddPatient, handleDeletePatient, handleCreateFollowUp, updatePatientStatus, handleSmartAnagraficaChange, handleClinicalChange, handleResponseChange, handleFlagChange, user, configError } = usePatientData();
  const [tab, setTab] = useState('pre_colloquio'); 
  const [isDoctorUnlocked, setIsDoctorUnlocked] = useState(false); 
  // showLoginModal rimosso
  const [patientMode, setPatientMode] = useState(false);
  const [modalConfig, setModalConfig] = useState<any>({ isOpen: false, title: '', message: '', onConfirm: null });
  const [toast, setToast] = useState<any>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');

  const showToast = (message: string, type = 'info') => { setToast({ message, type }); setTimeout(() => setToast(null), 3000); };
  const confirmAction = (title: string, message: string, action: () => Promise<void>) => { setModalConfig({ isOpen: true, title, message, onConfirm: async () => { await action(); setModalConfig((prev: any) => ({ ...prev, isOpen: false })); } }); };

  const handleExportJSON = () => {
    if (!anagraficaData || !clinicalData) { showToast('Dati incompleti per esportazione', 'warning'); return; }
    const exportData = { id: currentPatientId, anagrafica: anagraficaData, clinicalCurrent: clinicalData, exportedAt: new Date().toISOString(), appVersion: APP_VERSION };
    const jsonString = JSON.stringify(exportData, null, 2);
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `ParkyMed_${anagraficaData.cognome || 'Paziente'}_${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast('Esportazione JSON completata', 'success');
  };

  const handleImportJSON = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        if (!data.anagrafica || !data.id) throw new Error("File JSON non valido o incompleto");
        const { patients } = getCollections(); // Use helper
        await setDoc(doc(patients, data.id), { ...data, lastUpdate: new Date().toISOString() }, { merge: true });
        showToast(`Paziente ${data.anagrafica.cognome} importato con successo!`, 'success');
        e.target.value = ''; 
      } catch (err: any) { console.error(err); showToast('Errore importazione: ' + err.message, 'error'); }
    };
    reader.readAsText(file);
  };

  const handleTabChange = (newTab: string) => { setTab(newTab); };
  
  const startPatientSelfService = async () => { await handleAddPatient(); setPatientMode(true); setTab('pre_colloquio'); showToast('Benvenuto. Compila i dati richiesti.', 'info'); };
  const enterPatientMode = () => { setPatientMode(true); setTab('pre_colloquio'); showToast('Modalità Paziente attiva. Interfaccia bloccata.', 'info'); };
  
  const exitPatientMode = () => { setPatientMode(false); setView('home'); };
  
  const handleDoctorEnter = () => { 
    setIsDoctorUnlocked(true); 
    if (patientMode) setPatientMode(false); 
    setView('home'); 
  };

  const filteredAndSortedPatients = useMemo(() => {
    let result = patientsList.filter(p => {
        const term = searchTerm.toLowerCase();
        const fullName = `${p.anagrafica?.nome || ''} ${p.anagrafica?.cognome || ''}`.toLowerCase();
        const matchesSearch = fullName.includes(term);
        const matchesFav = onlyFavorites ? (p.patientStatus === 'favorite' || p.isFavorite) : true;
        const matchesStatus = statusFilter ? p.patientStatus === statusFilter : true;
        return matchesSearch && matchesFav && matchesStatus;
    });

    return result.sort((a, b) => {
      const statusA = a.patientStatus || (a.isFavorite ? 'favorite' : null);
      const statusB = b.patientStatus || (b.isFavorite ? 'favorite' : null);
      const priorityA = statusA ? STATUS_CONFIG[statusA]?.priority || 0 : 0;
      const priorityB = statusB ? STATUS_CONFIG[statusB]?.priority || 0 : 0;
      if (priorityA !== priorityB) return priorityB - priorityA;
      return new Date(b.lastUpdate || 0).getTime() - new Date(a.lastUpdate || 0).getTime();
    });
  }, [patientsList, searchTerm, onlyFavorites, statusFilter]);

  if (view === 'landing') return ( <> <GlobalStyles /> <LandingPage onDoctorEnter={handleDoctorEnter} onPatientEnter={startPatientSelfService} /> </> );

  if (view === 'home') return (
    <div className="max-w-4xl mx-auto p-6 min-h-screen bg-slate-50 font-sans">
       <div className="flex justify-between items-center mb-6">
         <div>
           <h1 className="text-2xl font-bold text-blue-800 flex items-center gap-2"><Brain className="text-blue-600"/> ParkyMed <span className="text-sm font-normal text-gray-500">v{APP_VERSION}</span></h1>
           <div className="text-sm font-normal text-gray-500 mt-1">Gestione Pazienti Semplificata</div>
         </div>
         <div className="flex gap-2">
            <button onClick={() => setView('landing')} className="text-slate-500 hover:text-slate-800 p-2 rounded-lg bg-white border border-slate-200" title="Esci"><LogOut size={18}/></button>
            <button onClick={handleAddPatient} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-lg hover:bg-blue-700 transition-colors"><Plus size={18}/> Nuovo Paziente</button>
         </div>
       </div>

       {configError && <ConfigHelpModal type={configError} />}

       <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-200 mb-6 flex flex-col md:flex-row gap-4 items-center animate-fadeIn">
          <div className="relative flex-1 w-full">
             <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-5 h-5" />
             <input type="text" placeholder="Cerca paziente per nome..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 transition-all" />
          </div>
          <div className="relative w-full md:w-auto">
             <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4" />
             <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-full pl-10 pr-8 py-2 bg-white border border-slate-200 rounded-lg outline-none focus:ring-2 focus:ring-blue-500 appearance-none cursor-pointer text-sm font-medium text-slate-600">
                <option value="">Tutti gli stati</option>
                {STATUS_ENTRIES.map(([key, config]) => (<option key={key} value={key}>{config.label}</option>))}
             </select>
             <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 w-4 h-4 pointer-events-none" />
          </div>
          <button onClick={() => setOnlyFavorites(!onlyFavorites)} className={`flex items-center gap-2 px-4 py-2 rounded-lg border font-bold transition-all w-full md:w-auto justify-center ${onlyFavorites ? 'bg-yellow-50 border-yellow-400 text-yellow-700' : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'}`}>
             <Star size={18} className={onlyFavorites ? "fill-yellow-500 text-yellow-500" : ""} />
             <span className="hidden sm:inline">Preferiti</span>
          </button>
       </div>

       <div className="bg-white rounded-xl shadow overflow-visible min-h-[300px]">
          {filteredAndSortedPatients.map(p => {
             const currentStatus = p.patientStatus || (p.isFavorite ? 'favorite' : null);
             const statusConfig = currentStatus ? STATUS_CONFIG[currentStatus] : null;
             return (
               <div key={p.id} onClick={() => { setCurrentPatientId(p.id); setView('patient'); }} className={`p-4 border-b hover:bg-slate-50 cursor-pointer flex justify-between items-center group relative ${statusConfig ? 'bg-opacity-10 ' + statusConfig.bg.replace('100', '50') : ''}`}>
                  <div className="flex items-center gap-4">
                    <StatusSelector currentStatus={currentStatus} onSelect={(newStatus) => updatePatientStatus(p.id, newStatus)} />
                    <div>
                      <div className="font-bold flex items-center gap-2 text-slate-800">
                          {p.anagrafica?.cognome || 'Cognome'} {p.anagrafica?.nome || 'Nome'}
                          {statusConfig && <span className={`text-[10px] px-2 py-0.5 rounded-full uppercase font-bold tracking-wide border ${statusConfig.bg} ${statusConfig.color} border-current opacity-80`}>{statusConfig.label}</span>}
                      </div>
                      <div className="text-xs text-slate-400">Ultima modifica: {new Date(p.lastUpdate).toLocaleDateString()}</div>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentPatientId(p.id);
                        setTab('diario');
                        setView('patient');
                      }}
                      className="p-2 text-orange-500 hover:bg-orange-50 rounded-lg border border-transparent hover:border-orange-200 transition-all"
                      title="Apri Diario / Note Rapide"
                    >
                      <BookOpen size={18} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setCurrentPatientId(p.id);
                        setTab('clinica');
                        setView('patient');
                      }}
                      className="p-2 text-blue-500 hover:bg-blue-50 rounded-lg border border-transparent hover:border-blue-200 transition-all"
                      title="Vai a Cartella Clinica / Anamnesi"
                    >
                      <Activity size={18} />
                    </button>
                    <div className="w-px h-6 bg-slate-200 mx-1"></div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        confirmAction('Elimina Paziente', 'Sei sicuro di voler eliminare questo paziente? L\'azione è irreversibile.', () => handleDeletePatient(p.id));
                      }}
                      className="text-gray-300 hover:text-red-500 p-2 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>

               </div>
             );
          })}
          {filteredAndSortedPatients.length === 0 && <div className="p-8 text-center text-gray-400">
             {configError ? "Impossibile caricare i dati. Verifica la configurazione." : "Nessun paziente trovato con questi filtri."}
          </div>}
       </div>
       <ConfirmationModal config={modalConfig} onCancel={() => setModalConfig((prev: any) => ({ ...prev, isOpen: false }))} />
    </div>
  );

  if (view === 'patient') {
    return (
      <div className="min-h-screen bg-slate-50 pb-20">
         <div className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-sm">
           <div className="max-w-7xl mx-auto px-4">
             <div className="flex justify-between items-center h-16">
               <div className="flex items-center gap-4">
                  <button onClick={() => { if(patientMode) return; setView('home'); }} className={`p-2 rounded-lg transition-colors ${patientMode ? 'text-slate-300 cursor-not-allowed' : 'text-slate-600 hover:bg-slate-100'}`}>
                    <ArrowLeft size={20}/>
                  </button>
                  <div>
                    <h1 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                      {anagraficaData.cognome || 'Cognome'} {anagraficaData.nome || 'Nome'}
                      {patientMode && <span className="bg-emerald-100 text-emerald-700 text-[10px] px-2 py-0.5 rounded-full uppercase tracking-wider font-bold border border-emerald-200 flex items-center gap-1"><User size={10}/> Mode: Paziente</span>}
                    </h1>
                    <div className="text-xs text-slate-500 flex items-center gap-2">
                       {anagraficaData.cf} 
                       {!patientMode && <span className="text-slate-300">|</span>}
                       {!patientMode && <span className={saving ? "text-blue-600 font-bold" : "text-green-600 flex items-center gap-1"}>
                         {saving ? <><Loader2 size={10} className="animate-spin"/> Salvataggio...</> : <><Check size={10}/> Sincronizzato</>}
                       </span>}
                    </div>
                  </div>
               </div>

               <div className="flex items-center gap-2">
                 {patientMode ? (
                   <button onClick={exitPatientMode} className="text-slate-400 hover:text-red-600 p-2" title="Esci (Richiede PIN - Sim)">
                     <LogOut size={18}/>
                   </button>
                 ) : (
                   <>
                     <label className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer" title="Importa JSON">
                        <Upload size={18}/>
                        <input type="file" className="hidden" accept=".json" onChange={handleImportJSON}/>
                     </label>
                     <button onClick={handleExportJSON} className="p-2 text-slate-500 hover:bg-slate-100 rounded-lg" title="Esporta JSON">
                        <FileJson size={18}/>
                     </button>
                     <button onClick={enterPatientMode} className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg font-bold flex items-center gap-2 border border-transparent hover:border-emerald-200 transition-all">
                        <User size={18}/> <span className="hidden md:inline">Modalità Paziente</span>
                     </button>
                     <button onClick={handleSave} disabled={saving} className="bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center gap-2 shadow-md hover:bg-blue-700 transition-all ml-2">
                        <Save size={18}/> {saving ? '...' : 'Salva'}
                     </button>
                   </>
                 )}
               </div>
             </div>
             
             {/* TABS NAVIGATION */}
             <div className="flex gap-6 overflow-x-auto no-scrollbar -mb-px pt-2">
               {[
                 { id: 'pre_colloquio', label: '1. Pre-Colloquio', icon: ListChecks },
                 { id: 'anagrafica', label: '2. Anagrafica', icon: User },
                 { id: 'clinica', label: '3. Cartella Clinica', icon: Activity },
                 { id: 'diario', label: '4. Diario / Note', icon: BookOpen },
                 { id: 'documenti', label: '5. Documenti', icon: Paperclip },
               ].map(t => (
                 <button
                   key={t.id}
                   onClick={() => handleTabChange(t.id)}
                   className={`pb-3 flex items-center gap-2 text-sm font-bold whitespace-nowrap border-b-2 transition-all ${tab === t.id ? 'border-blue-600 text-blue-600' : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'}`}
                 >
                   <t.icon size={16}/> {t.label}
                 </button>
               ))}
             </div>
           </div>
         </div>

         {/* TAB CONTENT AREA */}
         <div className="max-w-7xl mx-auto p-4 md:p-8 animate-fadeIn">
            
            {/* 1. PRE-COLLOQUIO TAB */}
            {tab === 'pre_colloquio' && (
              <div className="max-w-3xl mx-auto">
                 <div className="bg-blue-50 border border-blue-200 rounded-xl p-6 mb-8 text-center">
                    <h3 className="text-xl font-bold text-blue-900 mb-2">Benvenuto in ParkyMed</h3>
                    <p className="text-blue-700 mb-6">Per favore, compila i dati preliminari prima della visita. I dati vengono salvati automaticamente.</p>
                    <PreColloquioRegistry anagraficaData={anagraficaData} onChange={handleSmartAnagraficaChange} />
                 </div>
                 <UnifiedClinicalEditor 
                    data={clinicalData} 
                    onChange={handleClinicalChange} 
                    onResponseChange={handleResponseChange} 
                    onFlagChange={handleFlagChange} 
                    anagrafica={anagraficaData}
                    sectionFilter={['pre_colloquio', 'history', 'lifestyle']}
                    hideExtras={patientMode} // Hide notes/flags in patient mode
                 />
              </div>
            )}

            {/* 2. ANAGRAFICA TAB */}
            {tab === 'anagrafica' && (
              <div className="max-w-4xl mx-auto">
                 {patientMode ? (
                   <div className="text-center py-20">
                     <Lock size={48} className="mx-auto text-slate-300 mb-4"/>
                     <h3 className="text-xl font-bold text-slate-500">Sezione Riservata al Personale Medico</h3>
                   </div>
                 ) : (
                   <AnagraficaEditorView anagraficaData={anagraficaData} handleAnagraficaChange={handleSmartAnagraficaChange} />
                 )}
              </div>
            )}

            {/* 3. CARTELLA CLINICA TAB */}
            {tab === 'clinica' && (
              <div className="max-w-5xl mx-auto">
                 {patientMode ? (
                   <div className="text-center py-20">
                     <Lock size={48} className="mx-auto text-slate-300 mb-4"/>
                     <h3 className="text-xl font-bold text-slate-500">Sezione Riservata al Personale Medico</h3>
                   </div>
                 ) : (
                   <UnifiedClinicalEditor 
                      data={clinicalData} 
                      onChange={handleClinicalChange} 
                      onResponseChange={handleResponseChange} 
                      onFlagChange={handleFlagChange} 
                      anagrafica={anagraficaData} 
                   />
                 )}
              </div>
            )}

            {/* 4. DIARIO TAB */}
            {tab === 'diario' && (
               <ClinicalDiary patientId={currentPatientId} user={user} patientName={anagraficaData.cognome} />
            )}

            {/* 5. DOCUMENTI TAB */}
            {tab === 'documenti' && (
               <DocumentManager patientId={currentPatientId} user={user} />
            )}

         </div>
         {toast && <ToastNotification notification={toast} onClose={() => setToast(null)} />}
      </div>
    );
  }

  return null; // Should not happen
}