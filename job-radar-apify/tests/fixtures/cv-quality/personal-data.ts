// Formas de escribir datos personales en un CV de Colombia o Venezuela, todas
// inventadas. `leak`: lo que no puede llegar al modelo ni al CV nuevo.
export const PERSONAL: { line: string; leak: string }[] = (
  `C.C. 1.234.567.890|567;CC 1234567890 de Bogotá|4567;Cédula de extranjería: 456789|456789;C.E. 456789|456789;PPT 5678901|5678901;Permiso por Protección Temporal: 5678901|5678901;PEP: 912345678|912345678;T.I. 1002345678|1002345678;NUIP 1002345678|1002345678;ID: 1.234.567.890|567;ID number: 1234567890|1234567890;Passport: AB123456|AB123456;Pasaporte AB123456|AB123456;No. de identificación: 1234567890|1234567890;Identificación: 1234567890|1234567890;CI V-12.345.678|345;C.I. 12345678|12345678;V-12.345.678|345;` +
  `Fecha de nacimiento: 12/03/1995|1995;Nacimiento: 12 de marzo de 1995|1995;Date of birth: March 12, 1995|1995;DOB 12/03/1995|1995;Edad: 29 años|29;29 años|29;Age: 29|29;Estado civil: casada|casada;Marital status: single|single;Soltera, 2 hijos|hijos;Madre de 2 hijos|hijos;Hijos: 2|Hijos;Sexo: femenino|femenino;Género: F|Género;Nacionalidad: venezolana|venezolana;` +
  `Cra 45 # 23-10 apto 302|23;Carrera 45 No 23 - 10|23;Cll 80 #12-34|12;Kra 7 # 12-30|12;Tv 5 # 4-3|Tv;Mz 5 casa 3 barrio El Prado|Mz;Barrio El Prado|Prado;Dirección: Calle 10 # 5-23|23;Dir. Calle 10 5-23|23;Address: 10 Main Street|Main;` +
  `Cel 3001234567|3001234567;+57 300 123 4567|123;(601) 7456789|7456789;601 745 6789|6789;Tel fijo 7456789|7456789;300-123-4567|123;300.123.4567|123;0414-1234567|1234567;+58 414 1234567|1234567;` +
  `EPS: Sura|Sura;RH: O+|O+;Grupo sanguíneo O positivo|positivo;Libreta militar 12345678 distrito 5|12345678;Salario aspirado: 2.000.000|2.000;Aspiración salarial $2.500.000|2.500;ana perez arroba gmail punto com|arroba;ana.perez@gmail|ana.perez;Referencias: Juan Pérez 3001234567|Pérez;Referencia laboral: Juan Pérez, jefe|Pérez`
).split(";").map((x) => ({ line: x.split("|")[0], leak: x.split("|")[1] }));

/** Líneas de trabajo que se parecen a un dato personal y tienen que quedarse enteras. */
export const NOT_PERSONAL = [
  "2019-2021", "2019 - 2021", "2019-03 a 2021-05", "TI 2019-2021", "PEP 8 y pruebas en Python", "Analista de TI", "ID de clientes en el sistema", "RUT y facturación electrónica", "Atención de 200 partos y nacimientos al año", "Género y diversidad: talleres para 40 docentes",
  "Seguridad social: afiliación a EPS y ARL", "Toma de muestras y clasificación de grupo sanguíneo", "Vendedora de ropa infantil para niños de 2 a 8 años", "Cuidado de 3 hijos de una familia en Cali", "5 años de experiencia en ventas", "Manejo de caja de 2.500.000 diarios", "Referencias de inventario: 6.500", "Ruta de reparto en la carrera 7", "Entrega en 45 barrios de Medellín", "Liquidación de salarios de 80 empleados",
  "Verificación de referencias laborales", "Rutas del barrio Restrepo y Kennedy con 40 clientes", "Handled 120 passport applications a week", "Managed references for 300 products", "Norma ISO 9001 y 14001", "NIT de proveedores en la base de datos", "Born Digital, agencia de mercadeo"
];
