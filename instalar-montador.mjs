import { copyFile, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { constants } from 'node:fs';

function supportsViteNode(version) {
  const [major, minor] = version.split('.').map(Number);
  return (major === 20 && minor >= 19) || (major === 22 && minor >= 12) || major > 22;
}

const projectRoot = process.cwd();
const packageDir = path.dirname(fileURLToPath(import.meta.url));
const installerPath = path.resolve(packageDir, 'montar-projeto.template.mjs');
const targetPath = path.resolve(projectRoot, 'montar-projeto.mjs');
const relativePackage = path.relative(projectRoot, packageDir);

if (relativePackage.startsWith('..') || path.isAbsolute(relativePackage)) {
  console.error('ERRO: o pacote precisa estar dentro da pasta raiz do projeto.');
  process.exit(1);
}

if (!supportsViteNode(process.versions.node)) {
  console.error(`Node.js ${process.versions.node} detectado. Este pacote requer Node.js 20.19+ ou 22.12+ (ou versão superior compatível).`);
  console.error('Atualize o Node.js e execute novamente. Nenhum arquivo foi alterado.');
  process.exit(1);
}

try {
  await stat(installerPath);
} catch {
  console.error('ERRO: arquivo do montador não encontrado dentro do pacote. Extraia a pasta completa.');
  process.exit(1);
}

try {
  const existing = await readFile(targetPath);
  const template = await readFile(installerPath);
  if (existing.equals(template)) {
    console.log('O montar-projeto.mjs já está instalado e corresponde a este pacote.');
    process.exit(0);
  }
  console.error('CONFLITO: já existe um montar-projeto.mjs diferente na raiz.');
  console.error('Ele foi preservado. Não substitua manualmente; envie esse aviso no chat para avaliarmos.');
  process.exit(1);
} catch (error) {
  if (error?.code !== 'ENOENT') throw error;
}

try {
  await copyFile(installerPath, targetPath, constants.COPYFILE_EXCL);
  console.log('Montador instalado com sucesso na raiz do projeto.');
  console.log('Próximo comando: node montar-projeto.mjs');
} catch (error) {
  if (error?.code === 'EEXIST') {
    console.error('CONFLITO: montar-projeto.mjs apareceu durante a instalação. Nenhum arquivo existente foi substituído.');
    process.exit(1);
  }
  throw error;
}
