# Junie — Delegación a subagentes

Reglas para delegar trabajo a subagentes especializados, inspirado en el esquema de OpenCode donde la delegación ocurre mediante **sesiones hijas** con alcance acotado y evidencia verificable.

## Principios de delegación

1. **Cada delegación es una sesión hija aislada.** El subagente trabaja en un contexto independiente con instrucciones completas y autocontenidas.
2. **El alcance es acotado.** No se delega "mejora el sistema X". Se delega "modifica la función Y en el archivo Z para hacer W".
3. **La evidencia es obligatoria.** Sin evidencia ejecutable, el informe se devuelve sin evaluar.
4. **La skill se carga explícitamente.** Todo encargo exige `carga la skill gi-game` para que el subagente conozca las reglas del proyecto.

## Estructura del encargo

Todo encargo a subagente sigue esta estructura:

### 1. Objetivo (una frase + criterio de éxito verificable)

```
**Objetivo:** Modificar el cálculo de daño en `CombatEngine.java` para aplicar el bonus de escudo.
**Criterio de éxito:** SelfTest pasa con el nuevo caso de prueba `testShieldBonusApplied()`.
```

### 2. Rutas exactas

Lista explícita de archivos que el subagente debe tocar:

```
**Rutas exactas:**
- `src/com/example/codegame/engine/CombatEngine.java`
- `src/com/example/codegame/test/CombatEngineTest.java`
```

### 3. Fragmentos críticos pegados

No se refiere a líneas por nombre. Se **pega el código relevante** para que el subagente no tenga que buscarlo:

```
**Fragmento crítico (CombatEngine.java:142-155):**
```java
public DamageResult calculateDamage(Ship attacker, Ship defender) {
    double baseDamage = attacker.getWeaponDamage();
    double armorReduction = defender.getArmor() * 0.5;
    return new DamageResult(Math.max(0, baseDamage - armorReduction));
}
```

### 4. Decisiones ya tomadas / qué NO tocar

```
**Decisiones:**
- El bonus de escudo es multiplicativo (×1.5), no aditivo.
- NO tocar `ArmorCalculator.java` — esa es otra tarea.
- NO cambiar la firma del método.
```

### 5. Alcance y límites

```
**Alcance:**
- Toca: `CombatEngine.java` (método `calculateDamage`), `CombatEngineTest.java` (nuevo test).
- NO toca: Cualquier otro archivo.
- Duración esperada: 3-5 pasos.
```

### 6. Carga de skill exigida

```
**Carga de skill:** `carga la skill gi-game` (+ la skill de dominio que aplique)
```

### 7. Nivel de investigación

```
**Nivel:** directa (el código está pegado, no hace falta buscar)
```

### 8. Evidencia mínima obligatoria

```
**Evidencia obligatoria:**
- Comando: `java -cp "build/classes:jar/*" com.example.codegame.SelfTest`
- Salida esperada: Todos los tests pasan, incluyendo `testShieldBonusApplied`.
```

### 9. ## Done exigido

```
**## Done:**
- Archivos tocados: `CombatEngine.java`, `CombatEngineTest.java`
- Comando de verificación: `java -cp "build/classes:jar/*" com.example.codegame.SelfTest`
- Salida esperada: `All tests passed.`
```

## Tipos de subagente y sus permisos

### Investigador (read-only)

- **Permisos:** Lectura de archivos, grep, glob. Sin escritura, sin shell.
- **Evidencia:** Citas `archivo:línea` de cada hecho material.
- **Uso:** Cuando se necesita entender el código antes de implementar.

```
Encarga a: subagente general_purpose con instrucciones de solo lectura.
Skill: gi-game + skill de dominio.
Evidencia: archivo:línea para cada hallazgo.
```

### Implementador (write + build)

- **Permisos:** Edición de archivos, build incremental, tests unitarios.
- **Evidencia:** Comando de build + tests con salida literal.
- **Uso:** Cuando se sabe qué cambiar y se necesita aplicar el cambio.

```
Encarga a: subagente con permisos de edición.
Skill: gi-game + skill de dominio.
Evidencia: `java -cp "build/classes:jar/*" com.example.codegame.SelfTest` + salida.
```

### Verificador (shell + tests)

- **Permisos:** Shell para ejecutar tests y build. Sin edición.
- **Evidencia:** Salida completa de los comandos de verificación.
- **Uso:** Cuando se necesita validar que los cambios cumplen los criterios.

```
Encarga a: subagente con permisos de shell.
Skill: gi-game.
Evidencia: `tools/run-tests.sh 01_logic 04_autopilot` + salida literal.
```

### Builder (shell + apkc)

- **Permisos:** Shell para `apkc`, `tcr`. Sin edición.
- **Evidencia:** Salida del build con código de éxito.
- **Uso:** Cuando se necesita compilar y empaquetar.

```
Encarga a: subagente con permisos de shell.
Skill: gi-game.
Evidencia: `tcr -c 3 -m 2G -r 128M apkc build --inc` + salida.
```

### Documentador (write docs only)

- **Permisos:** Escritura en `docs/`. Sin código, sin shell.
- **Evidencia:** Citas de los archivos modificados con los cambios.
- **Uso:** Cuando se necesita actualizar documentación sin tocar código.

```
Encarga a: subagente con permisos de edición en docs/.
Skill: gi-game.
Evidencia: `docs/systems/combate.md:45-50` mostrando la actualización.
```

## Validación del informe del subagente

El orquestador valida cada informe contra estos criterios:

### ✅ Informe aceptable

1. **Resultado claro:** El subagente declara qué hizo y qué quedó.
2. **Evidencia ejecutable:** Al menos un comando ejecutado con salida literal, o citas `archivo:línea`.
3. **Incertidumbre declarada:** Si hay dudas, se declaran explícitamente.
4. **## Done cumplido:** Los archivos exactos están tocados y el comando de verificación pasa.

### ❌ Informe rechazado

1. **Sin evidencia:** No hay comando ejecutado ni citas `archivo:línea`.
2. **Alcance excedido:** El subagente tocó archivos no autorizados.
3. **## Done incompleto:** Faltan archivos o el comando de verificación no pasa.
4. **Sin skill cargada:** El subagente no cargó `gi-game`.

**Acción:** Devolver el informe sin evaluar su contenido. Re-delegar con declaración escrita de qué falló.

## Re-delegación

Antes de volver a delegar la misma tarea al mismo subagente:

1. **Declara por escrito** qué devolvió el subagente en la primera delegación.
2. **Declara qué cambió** en el encargo (alcance, evidencia, fragmentos).
3. **Justifica por qué** se necesita re-delegar en lugar de corregir directamente.

Sin esta declaración escrita, **no hay re-delegación**.

## Plantilla base del encargo

La plantilla completa está en `.opencode/skills/gi-game/encargo.template.md`. Úsala como base para cada encargo.

## Ejemplo completo de delegación

### Encargo al implementador

```
Objetivo: Añadir el bonus de escudo al cálculo de daño en CombatEngine.java.

Rutas exactas:
- src/com/example/codegame/engine/CombatEngine.java
- src/com/example/codegame/test/CombatEngineTest.java

Fragmento crítico (CombatEngine.java:142-155):
[pegado aquí]

Decisiones:
- Bonus multiplicativo (×1.5).
- NO tocar ArmorCalculator.java.

Alcance:
- Toca: CombatEngine.java (calculateDamage), CombatEngineTest.java (nuevo test).
- NO toca: Cualquier otro archivo.

Carga de skill: carga la skill gi-game

Evidencia obligatoria:
- Comando: java -cp "build/classes:jar/*" com.example.codegame.SelfTest
- Salida esperada: All tests passed.

## Done:
- Archivos: CombatEngine.java, CombatEngineTest.java
- Comando: java -cp "build/classes:jar/*" com.example.codegame.SelfTest
- Salida: All tests passed.
```

### Validación del informe

El subagente retorna:

```
He modificado CombatEngine.java para aplicar el bonus de escudo (×1.5) cuando el defensor tiene escudo activo.
He añadido testShieldBonusApplied() en CombatEngineTest.java.

Evidencia:
$ java -cp "build/classes:jar/*" com.example.codegame.SelfTest
Running tests...
✓ testShieldBonusApplied
✓ testBasicDamage
✓ testArmorReduction
All tests passed.

## Done:
- Archivos tocados: CombatEngine.java, CombatEngineTest.java ✓
- Comando verificado: SelfTest pasa ✓
```

**Resultado:** Informe aceptable. El orquestador reporta al usuario con la evidencia.
