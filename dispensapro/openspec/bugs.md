# Doctor Consultation workspace

## critical

- [x] prescriptions api getting SQL error. could not execute statement [Unique index or primary key violation: \"PUBLIC.CONSTRAINT_INDEX_A ON PUBLIC.PRESCRIPTION(VISIT_ID NULLS FIRST) VALUES ( /* 1 */ CAST(X'e55e11be00294f0ab6d550f61c6494b4' AS BINARY(16)) )\"; SQL statement:\ninsert into prescription (created_at,doctor_id,patient_id,status,tenant_id,updated_at,visit_id,id) values (?,?,?,?,?,?,?,?) [23505-232]] [insert into prescription (created_at,doctor_id,patient_id,status,tenant_id,updated_at,visit_id,id) values (?,?,?,?,?,?,?,?)]; SQL [insert into prescription (created_at,doctor_id,patient_id,status,tenant_id,updated_at,visit_id,id) values (?,?,?,?,?,?,?,?)]; constraint [PUBLIC.CONSTRAINT_INDEX_A]" - fix : add DESC by visit date logic for repository function - why : to get the latest prescription for a visit. unless we add this, it will always return the a random visit instead of the latest visit.

- [] 


## high

- [] 

## medium

- [x] clinical notes saving to a different visit — fixed by consultation-draft-persistence: the draft is addressed by visitId; verified in the browser with a patient who had two open visits (notes landed on the current visit)

## low

- [x] visit Notes not displying in the patient visits section
- [x] current consultation booking Date Time should be shown instead of last Visit date.


Scenarios to check :
- [] 
- [] edge case 1 : what if the patient not arrived? is it handled? how to handle 
- [] edge case 2 : what if the patient does not need medicine. how to skip Prescription builder part?