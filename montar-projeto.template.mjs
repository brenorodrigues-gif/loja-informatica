#!/usr/bin/env node
import { copyFile, mkdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { constants } from 'node:fs';
import { fileURLToPath } from 'node:url';

function supportsViteNode(version) {
  const [major, minor] = version.split('.').map(Number);
  return (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22;
}

function isInside(parent, candidate) {
  const relative = path.relative(parent, candidate);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function validateRelativePath(value, label) {
  if (typeof value !== 'string' || value.trim() === '' || path.isAbsolute(value)) {
    throw new Error(`${label}: caminho inválido.`);
  }
  const normalized = value.replaceAll('\\', '/');
  if (normalized.split('/').some((part) => part === '..' || part === '.')) {
    throw new Error(`${label}: caminhos relativos com . ou .. não são permitidos.`);
  }
  return normalized;
}

const projectRoot = process.cwd();
const packageRoot = path.resolve(projectRoot, 'pacote-01-fundacao');
const manifestPath = path.join(packageRoot, 'manifest.json');
const args = new Set(process.argv.slice(2));
const allowedArgs = new Set(['--dry-run']);
for (const arg of args) {
  if (!allowedArgs.has(arg)) {
    console.error(`Opção não reconhecida: ${arg}`);
    console.error('Uso: node montar-projeto.mjs [--dry-run]');
    process.exit(1);
  }
}

if (!supportsViteNode(process.versions.node)) {
  console.error(`Node.js ${process.versions.node} detectado. Este pacote requer Node.js 20.19+ ou 22.12+ (ou versão superior compatível).`);
  console.error('Atualize o Node.js antes de aplicar o pacote.');
  process.exit(1);
}

if (!isInside(projectRoot, packageRoot)) {
  console.error('ERRO: pasta do pacote fora da raiz do projeto.');
  process.exit(1);
}

let manifest;
try {
  manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
} catch (error) {
  console.error('Não foi possível ler pacote-01-fundacao/manifest.json.');
  console.error(error.message);
  process.exit(1);
}

if (manifest.id !== 'pacote-01-fundacao' || !Array.isArray(manifest.files) || manifest.files.length === 0) {
  console.error('Manifesto inválido ou incompatível com este montador.');
  process.exit(1);
}

const operations = [];
const conflicts = [];

try {
  for (const item of manifest.files) {
    const sourceRelative = validateRelativePath(item.source, 'Origem');
    const targetRelative = validateRelativePath(item.target, 'Destino');
    const sourcePath = path.resolve(packageRoot, sourceRelative);
    const targetPath = path.resolve(projectRoot, targetRelative);

    if (!isInside(packageRoot, sourcePath) || !isInside(projectRoot, targetPath)) {
      throw new Error(`Caminho fora dos limites permitido: ${item.target}`);
    }

    const sourceStats = await stat(sourcePath);
    if (!sourceStats.isFile()) throw new Error(`A origem não é um arquivo: ${item.source}`);
    const sourceBuffer = await readFile(sourcePath);
    let action = 'CRIAR';

    try {
      const targetStats = await stat(targetPath);
      if (!targetStats.isFile()) {
        conflicts.push(`${targetRelative} (o destino existe e não é arquivo)`);
        continue;
      }
      const targetBuffer = await readFile(targetPath);
      if (targetBuffer.equals(sourceBuffer)) action = 'IGNORAR (já está igual)';
      else conflicts.push(`${targetRelative} (já existe com conteúdo diferente)`);
    } catch (error) {
      if (error?.code !== 'ENOENT') throw error;
    }

    operations.push({ sourcePath, targetPath, targetRelative, action });
  }
} catch (error) {
  console.error(`ERRO ao validar o pacote: ${error.message}`);
  console.error('Nenhum arquivo foi copiado.');
  process.exit(1);
}

console.log(`\nPACOTE: ${manifest.name ?? manifest.id}`);
console.log(`VERSÃO: ${manifest.version ?? 'não informada'}`);
console.log(`PROJETO: ${projectRoot}\n`);
for (const operation of operations) {
  console.log(`  ${operation.action.padEnd(26)} ${operation.targetRelative}`);
}

if (conflicts.length > 0) {
  console.error('\nCONFLITOS DETECTADOS:');
  for (const conflict of conflicts) console.error(`  - ${conflict}`);
  console.error('\nOperação cancelada. Nenhum arquivo foi copiado ou sobrescrito. Envie esta lista no chat.');
  process.exit(1);
}

const toCreate = operations.filter((operation) => operation.action === 'CRIAR');
if (toCreate.length === 0) {
  console.log('\nTodos os arquivos já existem com o mesmo conteúdo. Nada precisa ser alterado.');
  process.exit(0);
}

if (args.has('--dry-run')) {
  console.log(`\nPrévia concluída: ${toCreate.length} arquivo(s) seriam criados. Nenhum arquivo foi alterado.`);
  process.exit(0);
}

if (!input.isTTY) {
  console.error('\nEste comando precisa ser executado em um terminal interativo para confirmar a aplicação.');
  console.error('Use --dry-run para apenas visualizar a operação.');
  process.exit(1);
}

const rl = createInterface({ input, output });
const answer = (await rl.question(`\nCriar ${toCreate.length} arquivo(s) acima? Digite "s" para confirmar: `)).trim().toLowerCase();
rl.close();

if (answer !== 's') {
  console.log('Operação cancelada pelo usuário. Nenhum arquivo foi alterado.');
  process.exit(0);
}

try {
  for (const operation of toCreate) {
    await mkdir(path.dirname(operation.targetPath), { recursive: true });
    await copyFile(operation.sourcePath, operation.targetPath, constants.COPYFILE_EXCL);
  }
  console.log(`\nPacote aplicado: ${toCreate.length} arquivo(s) criado(s).`);
  console.log('Nenhum arquivo existente foi sobrescrito.');
  console.log('\nPróximo passo: npm install');
} catch (error) {
  console.error(`\nFalha ao aplicar o pacote: ${error.message}`);
  console.error('O montador não sobrescreve arquivos existentes. Verifique os arquivos criados antes de tentar novamente.');
  process.exit(1);
}
