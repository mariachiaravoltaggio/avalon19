/**
 * Genera i blocchi PrimeBlocks del progetto a partire dall'export del sito.
 *
 *   node scripts/generate-primeblocks.mjs <percorso/primeblocks-code.json>
 *
 * Input: primeblocks-code.json (export fatto dal browser con la licenza) e
 *        scripts/primeblocks-meta.json (catalogo del sito: titoli, Free/New, ordine).
 * Output (codice con licenza, escluso da git finché il repository è pubblico):
 *   src/app/pages/blocks/premium/<categoria>/<sottocategoria>/<Nome>.ts   componente per l'anteprima
 *   src/app/pages/blocks/premium/registry.generated.ts                   elenco blocchi (lazy)
 *   public/blocks-code/<categoria>/<sottocategoria>/<Nome>.json          codice copiabile Angular/React
 *
 * Il codice Angular è adattato al progetto: classi Tailwind 4 -> Tailwind 3, opzioni PrimeNG 20+ -> PrimeNG 19,
 * "@" nel testo dei template -> &#64;.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const input = process.argv[2];
if (!input) {
    console.error('Uso: node scripts/generate-primeblocks.mjs <primeblocks-code.json>');
    process.exit(1);
}

const code = JSON.parse(fs.readFileSync(input, 'utf8'));
const meta = JSON.parse(fs.readFileSync(path.join(root, 'scripts/primeblocks-meta.json'), 'utf8'));

const premiumDir = path.join(root, 'src/app/pages/blocks/premium');
const codeDir = path.join(root, 'public/blocks-code');
fs.rmSync(premiumDir, { recursive: true, force: true });
fs.rmSync(codeDir, { recursive: true, force: true });

// --- Tailwind 4 -> Tailwind 3 -------------------------------------------------

/** utility rinominate in v4 (valore v4 -> equivalente v3) */
const RENAMED = {
    'shadow-xs': 'shadow-sm',
    'shadow-sm': 'shadow',
    'drop-shadow-xs': 'drop-shadow-sm',
    'drop-shadow-sm': 'drop-shadow',
    'blur-xs': 'blur-sm',
    'blur-sm': 'blur',
    'backdrop-blur-xs': 'backdrop-blur-sm',
    'backdrop-blur-sm': 'backdrop-blur',
    'rounded-xs': 'rounded-sm',
    'rounded-sm': 'rounded',
    'outline-hidden': 'outline-none',
    ring: 'ring-1',
    'ring-3': 'ring',
    'bg-linear-to-t': 'bg-gradient-to-t',
    'bg-linear-to-tr': 'bg-gradient-to-tr',
    'bg-linear-to-r': 'bg-gradient-to-r',
    'bg-linear-to-br': 'bg-gradient-to-br',
    'bg-linear-to-b': 'bg-gradient-to-b',
    'bg-linear-to-bl': 'bg-gradient-to-bl',
    'bg-linear-to-l': 'bg-gradient-to-l',
    'bg-linear-to-tl': 'bg-gradient-to-tl'
};

/** varianti angolari dei rounded (rounded-t-sm, rounded-tl-xs, ...) */
for (const side of ['t', 'r', 'b', 'l', 'tl', 'tr', 'br', 'bl', 's', 'e', 'ss', 'se', 'es', 'ee']) {
    RENAMED[`rounded-${side}-xs`] = `rounded-${side}-sm`;
    RENAMED[`rounded-${side}-sm`] = `rounded-${side}`;
}

const stats = { important: 0, renamed: 0 };

/** converte un singolo token di classe (con eventuali varianti "hover:", "md:") */
function convertToken(token) {
    let t = token;
    // importante: v4 "text-base!" / "md:p-0!" -> v3 "!text-base" / "md:!p-0"
    let important = false;
    if (t.endsWith('!') && t.length > 1) {
        t = t.slice(0, -1);
        important = true;
        stats.important++;
    }
    const i = t.lastIndexOf(':');
    const variants = i >= 0 ? t.slice(0, i + 1) : '';
    let base = i >= 0 ? t.slice(i + 1) : t;
    const neg = base.startsWith('-') ? '-' : '';
    if (neg) base = base.slice(1);
    if (RENAMED[base]) {
        base = RENAMED[base];
        stats.renamed++;
    }
    return variants + (important ? '!' : '') + neg + base;
}

/** stringhe che contengono classi: attributi class/styleClass/...Class e stringhe JS usate come classi */
function convertClassString(value) {
    return value.replace(/[^\s]+/g, (tok) => (/^[!\w:\[\]\/.%#()&>*-]+$/.test(tok) && /[a-z]/.test(tok) ? convertToken(tok) : tok));
}

function tailwind3(src) {
    // attributi statici: class="..." styleClass="..." enterFromClass="..." containerClass="..."
    let out = src.replace(/(\b[\w-]*[cC]lass(?:Name)?\s*=\s*)"([^"]*)"/g, (m, attr, val) => attr + '"' + convertClassString(val) + '"');
    // stringhe tra apici singoli (una sola passata, per non convertire due volte): binding come
    // [class]="'...'" / [ngClass]="{ '...': cond }" e proprietà TS (color: 'bg-blue-500 text-white!'),
    // solo se la stringa sembra una lista di classi
    out = out.replace(/'([^'\n]*)'/g, (m, v) => (looksLikeClasses(v) ? "'" + convertClassString(v) + "'" : m));
    return out;
}

/** stringa fatta solo di token "da classe" (minuscoli, con trattino o "!" finale): le altre stringhe restano intatte */
function looksLikeClasses(v) {
    const toks = v.trim().split(/\s+/).filter(Boolean);
    const token = /^(?:[a-z0-9\[\]\/.%#()&*>_-]+:)*!?-?[a-z][a-z0-9\[\]\/.%#()_-]*!?$/;
    return toks.length > 0 && toks.every((t) => token.test(t)) && toks.some((t) => t.includes('-') || t.endsWith('!'));
}

// --- PrimeNG 20+/Angular 20+ -> PrimeNG 19/Angular 19 ---------------------------------

const BLOCK_KEYWORDS = 'if|else|for|switch|case|default|defer|placeholder|loading|error|empty|let';

function primeng19(src) {
    let out = src
        // StyleClass e MultiSelect: opzioni che in PrimeNG 19 non esistono
        .replace(/\s+\[hideOnResize\]="[^"]*"/g, '')
        .replace(/\s+hideOnResize(?:="[^"]*")?(?=[\s>])/g, '')
        .replace(/\s+\[highlightOnSelect\]="[^"]*"/g, '')
        // textarea: in PrimeNG 19 la direttiva si chiama pTextarea
        .replace(/\bpInputTextarea\b/g, 'pTextarea')
        // severity: "warning" -> "warn"; binding dinamici non tipizzati
        .replace(/severity="warning"/g, 'severity="warn"')
        .replace(/\[severity\]="(?!\$any\()([^"]+)"/g, '[severity]="$any($1)"')
        // ngModel senza name dentro un <form> genera un errore Angular (NG01352): standalone
        .replace(/<[^<>]*\[\(ngModel\)\][^<>]*>/g, (tag) => (/\sname=|ngModelOptions/.test(tag) ? tag : tag.replace(/(\[\(ngModel\)\]="[^"]*")/, '$1 [ngModelOptions]="{ standalone: true }"')));
    // "@" nel testo del template (es. email) è interpretato come blocco di controllo: usare &#64;
    out = out.replace(/(template:\s*`)([\s\S]*?)(`\s*[,}])/, (m, a, tpl, b) => a + tpl.replace(new RegExp(`@(?!(?:${BLOCK_KEYWORDS})\\b)(?=[A-Za-z])`, 'g'), '&#64;') + b);
    return out;
}

// --- generazione ---------------------------------------------------------------

const toKebab = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
const entries = [];
let missing = 0;

for (const [categoryId, category] of Object.entries(meta)) {
    for (const [subId, sub] of Object.entries(category.$subcategories)) {
        for (const b of Object.values(sub.$blocks)) {
            const key = `${categoryId}/${subId}/${b.name}`;
            const c = code[key];
            if (!c?.angular) {
                missing++;
                continue;
            }
            const angular = primeng19(tailwind3(c.angular));
            const className = (angular.match(/export class (\w+)/) ?? [])[1];
            if (!className) throw new Error('Classe non trovata in ' + key);

            const dir = path.join(premiumDir, categoryId, subId);
            fs.mkdirSync(dir, { recursive: true });
            // anteprima: selettore univoco, stessa classe esportata anche come BlockComponent
            const preview = angular.replace(/selector:\s*'[^']*'/, `selector: 'pb-${categoryId}-${subId}-${toKebab(b.name)}'`) + `\nexport { ${className} as BlockComponent };\n`;
            fs.writeFileSync(path.join(dir, `${b.name}.ts`), `// Generato da scripts/generate-primeblocks.mjs: non modificare a mano.\n// @ts-nocheck\n${preview}`);

            const cdir = path.join(codeDir, categoryId, subId);
            fs.mkdirSync(cdir, { recursive: true });
            fs.writeFileSync(path.join(cdir, `${b.name}.json`), JSON.stringify({ angular, react: c.react ?? '' }));

            entries.push({ categoryId, subId, name: b.name, title: b.title, free: !!b.free, isNew: !!b.new });
        }
    }
}

const registry = `// Generato da scripts/generate-primeblocks.mjs: non modificare a mano.
import { BlockDef } from '../data/block.model';

export const PREMIUM_BLOCKS: BlockDef[] = [
${entries
    .map(
        (e) =>
            `    { category: '${e.categoryId}', subcategory: '${e.subId}', name: '${e.name}', title: ${JSON.stringify(e.title)}, free: ${e.free}, isNew: ${e.isNew}, codeUrl: 'blocks-code/${e.categoryId}/${e.subId}/${e.name}.json', loadComponent: () => import('./${e.categoryId}/${e.subId}/${e.name}').then((m) => m.BlockComponent) }`
    )
    .join(',\n')}
];
`;
fs.writeFileSync(path.join(premiumDir, 'registry.generated.ts'), registry);

console.log(`Blocchi generati: ${entries.length} (mancanti nell'export: ${missing})`);
console.log(`Tailwind 4 -> 3: ${stats.important} classi "!" convertite, ${stats.renamed} utility rinominate`);
