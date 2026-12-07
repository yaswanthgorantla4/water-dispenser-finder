CREATE EXTENSION IF NOT EXISTS postgis;
CREATE TABLE dispensers (
 id serial PRIMARY KEY,
 name varchar(120) NOT NULL,
 water_types varchar(80) NOT NULL,
 indoor boolean NOT NULL,
 floor varchar(20),
 geom geometry(Point,4326) NOT NULL,
 CHECK ((indoor AND floor IS NOT NULL AND floor <> '') OR (NOT indoor AND (floor IS NULL OR floor = '')))
);
CREATE INDEX dispensers_geom_idx ON dispensers USING gist(geom);
INSERT INTO dispensers(name,water_types,indoor,floor,geom) VALUES
 ('Demo campus dispenser','still,sparkling',true,'0',ST_SetSRID(ST_MakePoint(10.178,54.333),4326)),
 ('Demo outdoor dispenser','still',false,NULL,ST_SetSRID(ST_MakePoint(10.14,54.32),4326));
