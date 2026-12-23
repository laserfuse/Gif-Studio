<p align="center">
  <img src="src/assets/logo.png" alt="Gif Studio" width="320" />
</p>

Gif Studio est un éditeur web qui permet de sélectionner un extrait vidéo et de l’exporter au format GIF.

## Fonctionnalités

- Charger ou déposer une vidéo MP4, MOV ou WebM.
- Prévisualiser la vidéo et choisir le début et la fin de l’extrait au centième de seconde.
- Régler la lecture, les FPS (8, 12 ou 15) et la largeur du GIF (320, 480 ou 640 px).
- Encoder puis télécharger le GIF directement depuis le navigateur.

La vidéo est traitée localement et n’est pas téléversée. L’avatar de la page Crédits, lui, est chargé depuis GitHub.

## Démarrer en local

Installez les dépendances, puis lancez le serveur de développement :

```powershell
npm.cmd install
npm.cmd run dev
```

Ouvrez l’adresse locale indiquée par Vite.

Pour créer et prévisualiser le build de production :

```powershell
npm.cmd run build
npm.cmd run preview
```

Sous PowerShell, `npm.cmd` peut être nécessaire si la stratégie d’exécution bloque `npm.ps1`. Dans un autre terminal, utilisez les commandes `npm` équivalentes.

## Technologies

- HTML, CSS et JavaScript
- API vidéo et Canvas du navigateur
- [gifenc](https://github.com/mattdesl/gifenc) pour l’encodage GIF
- [Vite](https://vite.dev/) pour le serveur de développement et le build

## Pages

- `index.html` : éditeur vidéo vers GIF
- `credits.html` : créateur, technologies et crédits
- `licence.html` : résumé de la licence du projet

## Licence

Le projet est proposé sous licence [CC BY-NC 4.0](./licence.html). Les composants tiers restent soumis à leurs propres licences; `gifenc` est distribué sous licence MIT.
