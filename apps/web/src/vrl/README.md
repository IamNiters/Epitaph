# VRL 1.0 dans GraphLabs

Depuis un nœud **Sorties**, ouvrez une image ou choisissez **Écrire en VRL**. Avec une seule image, **Agrandir** ou la poignée de redimensionnement affiche l’image entière et les annotations actives. Avec plusieurs images, **Comparer** ouvre deux sélecteurs côte à côte. Chaque image reste éditable dans la même modale.

Dans l’éditeur, choisissez l’image entière, un rectangle, une ellipse ou un polygone. Sélectionnez une zone puis un glyphe, ou commencez par le glyphe. L’inspecteur règle l’intensité, la couleur, les ancres et les notes. **Retouche IA** affiche le rendu du moteur disponible. Dans cette version, le rendu s’effectue localement et sans frais. Une fois la comparaison avant/après affichée, **Accepter comme nouvelle version** ajoute un PNG au projet et au nœud Sorties.

## Intégration et stockage

GraphLabs utilise le canevas existant pour les nœuds, le JSON de workflow pour leur largeur et les références aux versions acceptées, et l’API privée des médias pour l’image source et l’enregistrement du PNG. Aucun changement de base de données ni de routes. La galerie rend la version acceptée réutilisable comme entrée d’un autre nœud.

Le registre, le validateur et le compilateur sont indépendants de GraphLabs, de React, du canvas et de KIE. Le moteur travaille sur des données RGBA. Seule la couche navigateur utilise Canvas 2D pour décoder l’image orientée et encoder le PNG. Les annotations et le manifeste de rendu sont conservés dans le navigateur, par compte et par image. Deux onglets ne peuvent pas écraser silencieusement une révision déjà modifiée lors d’une sauvegarde séquentielle. L’historique d’annulation couvre la session ouverte. Pour transférer les annotations entre navigateurs, utilisez le JSON VRL. Ce fichier référence l’image et peut être associé explicitement à une autre image de mêmes dimensions.

Le [schéma JSON Draft 2020-12](./vrl.schema.json) est généré à partir du registre. Le validateur ajoute les contraintes transversales comme les IDs et ordres uniques, la géométrie contenue dans l’image et les limites cumulées. Le rendu local refuse les masques référencés par un asset. Les régions vectorielles sont rasterisées dans le repère source, indépendamment du zoom et de la taille de l’écran.

## Capacités vérifiées

Les intensités s’appliquent aux canaux sRGB décodés. Les EV utilisent le facteur 2^EV, le contraste varie autour de 128, la saturation interpole avec une luminance pondérée et la température décale le rouge et le bleu. La netteté et le lissage utilisent un voisinage 3 × 3. La recoloration locale interpole vers la couleur indiquée. Le contour progressif décroît à l’intérieur de la région. La rotation utilise le plus proche voisin avec fond transparent.

| Opération | UI et validation | Local | IA distante | Vérification |
|---|---|---|---|---|
| dodge | Oui | Exposition + | — | Sens et masque |
| burn | Oui | Exposition − | — | Sens et masque |
| contrast_up | Oui | Oui | — | Valeurs RGBA |
| contrast_down | Oui | Oui | — | Valeurs RGBA |
| saturate | Oui | Oui | — | Valeurs RGBA |
| desaturate | Oui | Oui | — | Valeurs RGBA |
| warm | Oui | Oui | — | Valeurs RGBA |
| cool | Oui | Oui | — | Valeurs RGBA |
| sharpen | Oui | Oui | — | Valeurs RGBA |
| soften | Oui | Oui | — | Valeurs RGBA |
| remove | Oui | Bloqué | Indisponible | Blocage |
| clone | Oui | Aux ancres | — | Copie et protection |
| move | Oui | Bloqué | Indisponible | Limites du compilateur |
| crop | Oui | Rectangle | — | Dimensions et ordre |
| extend | Oui | Bloqué | Indisponible | Limites du compilateur |
| rotate | Oui | Image entière | — | Dimensions et ordre |
| recolor | Oui | Couleur uniforme | — | Valeurs RGBA |
| create | Oui | Bloqué | Via « Générer depuis ces annotations » | Prompt et région |
| preserve | Oui | Masque strict | — | Pixels protégés inchangés |

La catégorie **Créatif** propose **Générer ici** : tracez une zone et décrivez ce qu’il faut y créer (par exemple « une montre dorée au poignet »). Elle peut aussi prendre une image de votre galerie comme référence de l’objet à créer : cette image est ajoutée aux images de référence du nœud de génération, et le prompt indique son numéro. Le rendu local ne l’exécute pas ; **Générer depuis ces annotations** l’envoie au modèle d’image avec l’emplacement de la zone. Le nœud créé reprend le modèle et les réglages qui ont produit l’image (sa variante avec images de référence pour un modèle texte seul), sinon le modèle d’image par défaut.

La protection s’applique avant la géométrie. Un recadrage avec protection exige une confirmation. Une seule transformation géométrique est autorisée par rendu. Le moteur limite la source à 16 mégapixels, à 8192 pixels par côté et à 64 instructions. Il limite aussi le coût de calcul des combinaisons lourdes. L’annulation intervient entre les opérations et avant la publication de l’aperçu.

Les opérations de suppression, déplacement avec comblement et extension attendent un adaptateur capable de vérifier le masque, les dimensions et les pixels hors zone. Elles peuvent être écrites et exportées, mais bloquent le rendu lorsqu’elles sont actives. Aucun fournisseur externe ni mock n’est appelé. Les masques dessinés au pinceau, les brouillons synchronisés et le contrôle de révision serveur restent hors de cette implémentation.

## Démarrage et vérification

Depuis apps/web, avec l’API Epitaph disponible à l’adresse configurée dans Vite :

    npm ci
    npm run dev
    npm run test:vrl
    npm run build

Pour rejouer le test navigateur, démarrez Vite avec npm run dev -- --port 5187 --strictPort, puis lancez node scripts/vrl-e2e.mjs. Le script utilise Playwright installé localement ou le chemin de son module via VRL_PLAYWRIGHT_PATH. Indiquez VRL_CHROMIUM_PATH pour utiliser un Chrome ou Chromium déjà installé. Le test monte le canevas réel avec une image et un enregistrement de version de test. Il couvre la modale, les deux modes de redimensionnement, l’écriture VRL, le zoom, le rechargement du brouillon, le rejet, l’acceptation d’un PNG et la comparaison côté à côte.
