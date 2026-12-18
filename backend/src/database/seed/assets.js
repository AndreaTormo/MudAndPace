const fs = require('fs');
const path = require('path');

const SEED_ASSETS_ROOT = path.join(__dirname, '..', '..', '..', '..', 'carousel_images');
const UPLOADS_ROOT = path.join(__dirname, '..', '..', '..', 'uploads');

const EVENT_IMAGE_FOLDERS = {
  '665a1b2c3d4e5f60718293e8': 'Vall_Boí',
  '665a1b2c3d4e5f60718293e9': 'Cadí-Moixeró',
  '665a1b2c3d4e5f60718293ea': 'chamonix',
  '665a1b2c3d4e5f60718293eb': 'val-daran',
  '665a1b2c3d4e5f60718293ec': 'zegama',
  '665a1b2c3d4e5f60718293ed': 'Zinal',
  '665a1b2c3d4e5f60718293ee': 'Manitou_Springs',
  '665a1b2c3d4e5f60718293ef': 'squaw-valley',
  '665a1b2c3d4e5f60718293f0': 'Silverton',
  '665a1b2c3d4e5f60718293f1': 'reunion',
  '665a1b2c3d4e5f60718293f2': 'montgo',
  '665a1b2c3d4e5f60718293f3': 'sierra-calderona',
  '665a1b2c3d4e5f60718293f4': 'courmayeur',
  '665a1b2c3d4e5f60718293f5': 'chamonix'
};;

function resetDirectory(targetDir) {
  fs.rmSync(targetDir, { recursive: true, force: true });
  fs.mkdirSync(targetDir, { recursive: true });
}

function copyFiles(sourceDir, targetDir) {
  for (const entry of fs.readdirSync(sourceDir, { withFileTypes: true })) {
    if (entry.isFile()) {
      fs.copyFileSync(path.join(sourceDir, entry.name), path.join(targetDir, entry.name));
    }
  }
}

module.exports = {
  SEED_ASSETS_ROOT,
  UPLOADS_ROOT,
  EVENT_IMAGE_FOLDERS,
  resetDirectory,
  copyFiles
};
