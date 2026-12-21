# Backup de Radio Legacy (Proyecto Café)

Respaldo completo creado antes de la reforma a **Proyecto Café Music Hub** (basado en MarkDown Music Hub, 100% aislado por Supabase y `localStorage`, con skin único de Proyecto Café).

## Contenido respaldado
- `components/ProyectoRadio.jsx`
- `components/RadioManager.jsx`
- `components/radio/*` (todos los componentes previos)
- `hooks/useRadioData.js`, `hooks/useRadioPlayer.js`, `hooks/useRadioSync.js`
- `utils/radioHelpers.js`, `utils/radioMetadataParser.js`, `utils/radioUploadHelper.js`

## Cómo restaurar
Si alguna vez necesitas volver a la versión anterior, copia los archivos desde `src/backup_radio_legacy/` de vuelta a sus carpetas equivalentes en `src/` y apunta las rutas `/Radio` y `/RadioManager` en `src/App.jsx` a los componentes restaurados.
