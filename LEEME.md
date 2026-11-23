# VitaCare · Proyecto reorganizado

El proyecto incluye 14 páginas HTML, un único CSS (`styles.css`), los JavaScript de cada función y las 3 fotografías que sí venían en el ZIP original. Conserva los colores del logo de VitaCare: azul cielo, verde menta y fondo claro.

## Iniciar

1. Instala Node.js 22.13 o posterior (se recomienda Node.js 24 o más reciente).
2. Abre la carpeta `VitaCare` en Visual Studio Code.
3. Abre Terminal y escribe `node server.js`.
4. Abre `http://localhost:3000` en tu navegador.

**Para probar cuentas y carrito sincronizado utiliza este servidor, no Live Server.** Las cuentas entre diferentes dispositivos requieren que ambos puedan conectarse a la misma instancia de servidor. Para internet público, configura HTTPS, almacenamiento persistente, copias de respaldo y despliegue seguro. La base de datos se crea en `datos/` y se excluye del ZIP.

## Editar un producto directamente en HTML

Abre `medicamentos.html`, `curacion.html`, `apoyo.html` o `producto.html`.
Cada producto está entre `<article class="product-card">` y `</article>`.
Los comentarios `PRODUCTO 01`, `PRODUCTO 02` indican cada bloque. Cambia los siguientes valores **en la misma tarjeta**:

- **Imagen:** `data-src=""` en `<img class="product-photo">` se cambia, por ejemplo, a `data-src="img/productos/fotografia.jpg"`. Copia el archivo a esa carpeta. No necesitas quitar la etiqueta ni agregar una nueva.
- **Nombre visible:** escribe el nombre entre `<h3 class="product-title"> ... </h3>`.
- **Categoría visible:** escribe una de las categorías en `<span class="category-label"> ... </span>`.
- **Descripción:** escribe el texto entre `<p class="product-desc"> ... </p>`.
- **Precio:** escribe por ejemplo `$85.00 MXN` dentro de `<strong class="product-price"> ... </strong>`.
- **Habilitar:** cuando el producto tenga los datos definitivos, quita `disabled` del botón. El carrito toma automáticamente nombre, categoría, precio e imagen de la tarjeta. **No necesitas repetir los valores en otra parte.**

**Importante:** los únicos valores válidos de categoría para el carrito son `Medicamentos`, `Pastilleros`, `Objetos de curación`, `Dispositivos de apoyo` y `Salud sexual`.

## Los 17 medicamentos

`medicamentos.html` contiene **17 tarjetas**. Los precios `$30.00`, `$45.00`, etc. son precios de **ejemplo** de la versión previa; no son precios reales de venta. Los 17 productos tienen campos claros para cambiar nombre, categoría, descripción y foto; mientras estén pendientes, sus botones permanecen deshabilitados. Las otras dos categorías conservan 9 tarjetas cada una sin inventar precios.

## Fotografías del pastillero

Para mostrar las tres vistas, coloca `frontal.jpeg`, `abierto.jpeg` y `detalles.jpeg` dentro de `img/productos/pastillero/`. Los botones **Frontal**, **Abierto** y **Detalle** cambiarán la imagen; si no existe todavía, se indica la ruta que falta, sin mostrar una foto inventada.

## Funciones que siguen disponibles

- Registro e inicio de sesión con contraseña procesada por el servidor y sesiones por cookie HTTP-only.
- Carrito de invitado local o sincronizado por cuenta, con cantidades y botón de quitar.
- **Generar ticket de compra** e **Imprimir ticket**. El ticket **es demostrativo** y **no procesa pagos**. Los precios enviados desde el navegador se guardan para demostración: no deben usarse para cobrar pedidos reales sin un catálogo de precios seguro en el servidor.
- Pastillero virtual: registro y edición de medicamentos, frecuencia, días, confirmación de tomas y avisos mientras la página está abierta.
- Todas las páginas utilizan `styles.css`; no se emplean estilos incrustados.

## Notas

Los archivos originales aportaron solamente `img/logo.jpeg`, `img/productos/medicamentos.jpg` e `img/productos/paracetamol.jpg`. Se respetaron las tarjetas sin fotografía en vez de fingir que existen imágenes individuales. El sistema no inventa información de los productos pendientes.

## Nueva sección Salud sexual y bienestar

- **`salud-sexual.html`**: sección educativa, sin registro, con temas de pubertad, consentimiento, anticoncepción, ITS y dudas frecuentes. Incluye fuentes oficiales de OMS, UNESCO e IMSS.
- **`salud-sexual-productos.html`**: catálogo independiente con 6 artículos por categoría general. Estos artículos son tipos genéricos, sin marcas, precios ni imágenes inventadas. Los botones permanecen deshabilitados hasta que verifiques y completes la información.
- Ambas páginas se enlazan desde el menú, Inicio y el catálogo general. Las demás páginas y sus productos se conservan.
- El nuevo valor válido de categoría para el carrito es `Salud sexual`, actualizado en `cart.js` y `server.js`.

### Completar una tarjeta de salud sexual

Edita en `salud-sexual-productos.html` la etiqueta `<h3 class="product-title">` para el nombre, `<span class="category-label">` para la categoría, `<p class="product-desc">` para la descripción y `<strong class="product-price">` para el precio (por ejemplo, `$85.00 MXN`). Para la fotografía, coloca el archivo en `img/productos/` y escribe su ruta en `data-src=""`. Quita `disabled` del botón de agregar solo cuando los datos estén completos.

La sección educativa es informativa, no una consulta médica. Revisa las fichas técnicas y las reglas aplicables antes de vender cualquier producto.

**Nota para visitantes adolescentes:** la página educativa no requiere cuenta; el registro de cuentas de la versión actual solo permite mayores de 18 años. La información educativa está disponible igualmente sin iniciar sesión. El carrito y el ticket son de demostración y no realizan cobros.
