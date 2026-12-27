DROP INDEX "reading_sensor_id_idx";--> statement-breakpoint
DROP INDEX "reading_created_at_idx";--> statement-breakpoint
CREATE INDEX "reading_sensor_id_created_at_idx" ON "sadranl_reading" USING btree ("sensor_id","created_at");--> statement-breakpoint
CREATE INDEX "reading_location_id_sensor_id_created_at_idx" ON "sadranl_reading" USING btree ("location_id","sensor_id","created_at");