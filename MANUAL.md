# Manual de uso — Panel de gestión

Guía para el equipo gestor de la biblioteca del Centro Cultural Antu Newen.
Con este panel se agregan, editan y dan de baja los libros y fanzines del
catálogo, y se controla su disponibilidad para lectura presencial.

## 1. Ingresar

1. Abre el catálogo en el navegador (la dirección que te entregue el equipo UAI).
2. Toca **Panel de gestión** (arriba a la derecha).
3. Ingresa el **usuario** y la **contraseña** del equipo. Si no los tienes,
   pídelos a la persona encargada del centro.
4. La sesión dura 14 días; si se cierra, vuelve a ingresar.

> El panel funciona igual en computador y en celular. Para escanear códigos o
> sacar fotos, el celular es más cómodo.

## 2. Agregar un ejemplar (camino rápido)

1. En el panel, toca **Nuevo ejemplar**.
2. Toca **Escanear** y apunta la cámara al código de barras del libro.
3. Cuando el sistema detecta el código:
   - se completa solo el **ISBN**, el **título**, el **autor(es)**, el **año**,
     la **descripción** y la **portada**;
   - revisa que los datos estén correctos y corrígelos si hace falta.
4. Elige la **categoría** en la lista.
5. Deja la **disponibilidad** en “Disponible” si el ejemplar está en la
   biblioteca.
6. Toca **Agregar ejemplar**. El sistema asigna el **código de ubicación**
   automáticamente (CCAN-L-### para libros, CCAN-Z-### para fanzines).

Tiempo esperado por ejemplar: **menos de 3 minutos**.

### Si el escáner no funciona

- Puedes escribir el ISBN a mano y tocar **Buscar** (con o sin guiones).
- En el computador del centro, un **lector USB de códigos** funciona directo:
  haz clic en el campo ISBN y dispara el lector.
- Si la cámara pide permisos, acéptalos. La cámara solo funciona con HTTPS
  (la dirección del catálogo en producción) o en `localhost`.

### Fanzines y libros sin datos

- Un **fanzine sin ISBN** se carga a mano: completa título, autor(es),
  categoría y **sube una foto de la portada** con el botón **Subir foto**
  (en el celular se abre la cámara).
- Si al buscar un ISBN aparece “No encontramos datos”, completa los campos a
  mano. El sistema guarda igual.
- Si el código de barras está dañado, escribe el ISBN o carga todo a mano.

## 3. Editar un ejemplar

1. Entra a **Ejemplares**.
2. Busca por título, autor o código.
3. Toca el **lápiz** de la fila.
4. Corrige lo que necesites y toca **Guardar cambios**.
5. Si cambias la portada, la anterior se elimina automáticamente.

## 4. Disponibilidad (lectura en sala)

En la lista **Ejemplares**, cada fila tiene un interruptor:

- **Activado** = “Disponible para lectura presencial”.
- **Desactivado** = “No disponible” (por ejemplo, prestado en sala o en
  reparación). La ficha pública lo muestra de inmediato.

Usa el interruptor en vez de eliminar: refleja el estado real sin perder el
registro del ejemplar.

## 5. Eliminar un ejemplar

1. En **Ejemplares**, toca el **basurero** de la fila.
2. Confirma en la ventana (“Eliminar”).
3. Se elimina el registro y su portada. **No se puede deshacer.**

Solo elimina si el ejemplar ya no pertenece a la colección (perdido, dado de
baja definitiva).

## 6. Categorías

En **Categorías** puedes:

- **Agregar** una categoría nueva (se usa de inmediato en los filtros del
  catálogo y en el formulario de ejemplares).
- **Renombrar** una categoría con el lápiz. Los ejemplares que la usan se
  actualizan solos.
- **Reordenar** con las flechas: es el orden en que aparecen en los filtros.
- **Eliminar** una categoría (pide confirmación). Si algún ejemplar la está
  usando, el sistema no lo permitirá: primero cambia esos ejemplares a otra
  categoría.

Las categorías iniciales son: Infancias, Poesía, Narrativa, Historia, Medio
Ambiente, Pueblos ancestrales, Afrodescendientes, LGBTQ+, Feminismos y
Fanzinoteca. Conviene mantener la lista corta y acordada con el centro.

## 7. Respaldo de datos

En el **Panel** (pantalla inicial) hay dos botones:

- **Exportar CSV**: planilla con todos los ejemplares (abre en Excel/Sheets).
- **Exportar JSON**: respaldo completo para sistemas.

Se recomienda descargar un CSV una vez al mes. Además, el equipo UAI puede
generar un respaldo completo de la base con `scripts/backup.sh`.

## 8. Preguntas frecuentes

**¿La comunidad necesita cuenta para ver el catálogo?**
No. El catálogo público es abierto: cualquiera puede buscar, filtrar y ver
fichas desde su celular.

**¿Se pueden prestar libros a domicilio?**
No por ahora. La colección es de lectura presencial; por eso cada ficha indica
si el ejemplar está disponible en la biblioteca.

**¿Qué pasa si dos personas cargan el mismo libro a la vez?**
El sistema asigna códigos distintos automáticamente, así que no se pisan. Pero
revisa la lista antes de cargar para no duplicar el mismo ejemplar.

**¿Puedo cargar desde el computador del centro sin cámara?**
Sí: escribe el ISBN y toca **Buscar**, o usa un lector USB.

**¿Quién puede ver el panel?**
Solo quienes tengan el usuario y la contraseña del equipo gestor. No compartas
la contraseña fuera del equipo; si se filtra, pide cambiarla.
