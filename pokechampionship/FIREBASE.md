# Conectar Poké Championship con Firebase

Son unos 10 minutos y solo se hace una vez.

1. Entra a https://console.firebase.google.com con tu cuenta de Google y crea un proyecto (por ejemplo `poke-championship`). Google Analytics no es necesario.
2. **Authentication.** En el menú, entra a Authentication, pulsa "Comenzar" y activa el proveedor **Google**.
3. **Dominios autorizados.** En Authentication > Configuración > Dominios autorizados agrega `geologycraft.lol` (y deja `localhost` para probar en tu PC).
4. **Firestore.** Entra a Firestore Database, crea la base de datos en modo producción y elige una ubicación cercana (por ejemplo `southamerica-east1`).
5. **Reglas.** En Firestore > Reglas, reemplaza todo por el contenido de `firestore.rules` y publica.
6. **App web.** En Configuración del proyecto > Tus apps, agrega una app web (ícono `</>`). Copia el objeto `firebaseConfig` que te muestra.
7. Pega ese objeto en `js/firebase-config.js`, reemplazando `null`.

Con eso aparece el botón "Entrar con Google" arriba a la derecha, la colección se guarda en la nube y la Copa del día tiene ranking.

El plan gratuito (Spark) alcanza de sobra para un grupo de amigos.
