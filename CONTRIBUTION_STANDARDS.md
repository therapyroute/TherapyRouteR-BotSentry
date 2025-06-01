# Contribution Standards & Development Guidelines

## 🎯 Overview

This document establishes mandatory development standards to maintain code quality, prevent data integrity issues, and ensure consistent naming conventions across the AI endpoint testing platform.

## 🚨 Critical Requirements

### 1. Database Schema Consistency

**MANDATORY**: All database changes must maintain alignment between:
- Drizzle schema definitions (`shared/schema.ts`)
- SQLite table creation statements (`server/storage.ts`)
- Field mapping utilities (`shared/field-mapping.ts`)

**Before any database change:**
1. Update Drizzle schema first
2. Update SQLite CREATE statements
3. Update field mapping constants
4. Test migration with existing data
5. Verify API contracts remain intact

### 2. Field Naming Conventions

**Database Layer (SQLite)**:
- Column names: `snake_case`
- Table names: `snake_case`
- Foreign keys: `table_name_id`

**TypeScript/API Layer**:
- Property names: `camelCase`
- Type names: `PascalCase`
- Enum values: `UPPER_CASE`

**Field Mapping**:
- Use centralized mapping utilities in `shared/field-mapping.ts`
- Never hardcode field transformations
- Test mapping functions for each entity type

### 3. Type Safety Requirements

**Storage Layer**:
```typescript
// ✅ Correct - Use typed interfaces
async function updateTrial(id: string, trial: Partial<Omit<Trial, 'id'>>): Promise<Trial | undefined>

// ❌ Incorrect - Avoid any types
async function updateTrial(id: string, trial: any): Promise<any>
```

**API Layer**:
```typescript
// ✅ Correct - Validate with Zod schemas
const validatedData = insertTrialSchema.parse(request.body);

// ❌ Incorrect - Direct assignment without validation
const trialData = request.body;
```

## 📋 Development Workflow

### Adding New Database Fields

1. **Update Schema** (`shared/schema.ts`):
   ```typescript
   export const trials = sqliteTable("trials", {
     // ... existing fields
     newField: text("new_field")  // Use snake_case in database
   });
   ```

2. **Update Database Creation** (`server/storage.ts`):
   ```sql
   CREATE TABLE IF NOT EXISTS trials (
     -- ... existing columns
     new_field TEXT
   );
   ```

3. **Update Field Mapping** (`shared/field-mapping.ts`):
   ```typescript
   export const TRIAL_FIELD_MAP = {
     // ... existing mappings
     newField: 'new_field'
   } as const;
   ```

4. **Add Migration** (for existing databases):
   ```typescript
   try {
     this.db.prepare('ALTER TABLE trials ADD COLUMN new_field TEXT').run();
   } catch (e) {
     // Column already exists
   }
   ```

5. **Update Storage Methods**:
   - Add field to SELECT mappings
   - Include in INSERT statements
   - Update field mapping in UPDATE operations

### Modifying Existing Fields

1. **Plan Migration Strategy**:
   - Determine if change is breaking
   - Plan data transformation if needed
   - Consider backward compatibility

2. **Update All Layers Simultaneously**:
   - Schema definition
   - Database structure
   - Field mappings
   - Storage methods
   - API contracts

3. **Test Thoroughly**:
   - Unit tests for field mappings
   - Integration tests for API endpoints
   - Database migration tests

## 🛡️ Quality Assurance

### Pre-Commit Checklist

- [ ] Schema changes reflected in all layers
- [ ] Field mappings updated and tested
- [ ] No hardcoded column names in business logic
- [ ] Type safety maintained throughout
- [ ] Migration path tested with existing data
- [ ] API contracts validated with Zod schemas

### Code Review Requirements

**Database Changes**:
- [ ] Drizzle schema matches SQLite CREATE statements
- [ ] Field mappings are complete and correct
- [ ] Foreign key relationships maintained
- [ ] Migration strategy documented

**API Changes**:
- [ ] Request/response validation with Zod
- [ ] Consistent camelCase in API contracts
- [ ] Error handling for invalid data
- [ ] Backward compatibility considered

**Type Safety**:
- [ ] No `any` types without justification
- [ ] Proper TypeScript interfaces used
- [ ] Runtime validation matches compile-time types
- [ ] Error messages are informative

### Testing Standards

**Unit Tests**:
```typescript
describe('Field Mapping', () => {
  it('should correctly map trial fields to database columns', () => {
    const trial = { primaryEndpointId: 'test-id', createdAt: 123456 };
    const mapped = trialMapping.toDatabase(trial);
    
    expect(mapped).toEqual({
      primary_endpoint_id: 'test-id',
      created_at: 123456
    });
  });
});
```

**Integration Tests**:
```typescript
describe('Trial API', () => {
  it('should create trial with proper field mapping', async () => {
    const trialData = { name: 'Test', primaryEndpointId: 'endpoint-1' };
    const response = await request(app)
      .post('/api/trials')
      .send(trialData);
    
    expect(response.body).toHaveProperty('primaryEndpointId', 'endpoint-1');
  });
});
```

## 📚 Common Patterns

### Storage Method Pattern

```typescript
async getEntity(id: string): Promise<Entity | undefined> {
  const stmt = this.db.prepare('SELECT * FROM entities WHERE id = ?');
  const result = stmt.get(id) as any;
  
  if (result) {
    return entityMapping.fromDatabase(result) as Entity;
  }
  return undefined;
}

async createEntity(entity: InsertEntity): Promise<Entity> {
  const id = nanoid();
  const mapped = entityMapping.toDatabase(entity);
  
  const stmt = this.db.prepare(`
    INSERT INTO entities (id, ${Object.keys(mapped).join(', ')})
    VALUES (?, ${Object.keys(mapped).map(() => '?').join(', ')})
  `);
  
  stmt.run(id, ...Object.values(mapped));
  return this.getEntity(id) as Promise<Entity>;
}
```

### API Route Pattern

```typescript
app.post('/api/entities', async (req, res) => {
  try {
    const validatedData = insertEntitySchema.parse(req.body);
    const entity = await storage.createEntity(validatedData);
    res.json(entity);
  } catch (error) {
    if (error instanceof z.ZodError) {
      res.status(400).json({ error: 'Invalid data', details: error.errors });
    } else {
      res.status(500).json({ error: 'Internal server error' });
    }
  }
});
```

## 🚨 Error Prevention

### Common Mistakes to Avoid

1. **Hardcoded Column Names**:
   ```typescript
   // ❌ Wrong
   const query = 'SELECT primary_endpoint_id FROM trials';
   
   // ✅ Correct
   const query = `SELECT ${TRIAL_FIELD_MAP.primaryEndpointId} FROM trials`;
   ```

2. **Missing Field Mappings**:
   ```typescript
   // ❌ Wrong
   return { ...result, endpointId: result.endpoint_id };
   
   // ✅ Correct
   return trialMapping.fromDatabase(result);
   ```

3. **Inconsistent Type Usage**:
   ```typescript
   // ❌ Wrong
   async updateTrial(id: string, data: any): Promise<any>
   
   // ✅ Correct
   async updateTrial(id: string, trial: Partial<Omit<Trial, 'id'>>): Promise<Trial | undefined>
   ```

### Debugging Tips

1. **Field Mapping Issues**:
   - Check console logs for field mapping errors
   - Verify database column names match mapping constants
   - Test with minimal data first

2. **Type Errors**:
   - Use TypeScript strict mode
   - Validate API data with Zod schemas
   - Check for null/undefined handling

3. **Database Errors**:
   - Verify foreign key constraints
   - Check for proper transaction handling
   - Test migration scripts with sample data

## 📖 Documentation Requirements

### New Features
- Document all new database fields
- Explain field mapping rationale
- Provide usage examples
- Document any breaking changes

### API Changes
- Update API documentation
- Include request/response examples
- Document error scenarios
- Specify backward compatibility impact

This standards document ensures consistent development practices and prevents the data integrity issues that could compromise the platform's reliability.