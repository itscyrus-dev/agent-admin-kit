-- 006_drop_dicts.sql
-- Remove data dictionary tables, triggers, seed menus, and role permissions

DROP TRIGGER IF EXISTS dict_items_store_revision ON dict_items;
DROP TRIGGER IF EXISTS dict_types_store_revision ON dict_types;
DROP TABLE IF EXISTS dict_items;
DROP TABLE IF EXISTS dict_types;

DELETE FROM menus
WHERE id IN ('menu-system-dicts', 'btn-dict-create', 'btn-dict-update', 'btn-dict-delete')
   OR view_id = 'system-dicts'
   OR permission LIKE 'system:dict:%';

UPDATE roles
SET permissions = COALESCE(
  (
    SELECT jsonb_agg(p)
    FROM jsonb_array_elements_text(permissions) AS p
    WHERE p NOT LIKE 'system:dict:%'
  ),
  '[]'::jsonb
)
WHERE EXISTS (
  SELECT 1
  FROM jsonb_array_elements_text(permissions) AS p
  WHERE p LIKE 'system:dict:%'
);

DELETE FROM casbin_rule
WHERE v1 = 'system:dict';
