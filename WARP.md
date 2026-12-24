# WARP.md

This file provides guidance to WARP (warp.dev) when working with code in this repository.

## Project Overview
DclassicApp is a modern Angular 22 application using the latest Angular features including:
- **Angular 22.3** with the new application builder
- **Zoneless change detection** (default in Angular 22, no provider needed)
- **Standalone components** architecture (no NgModules)
- **Angular Signals** for reactive state management
- **TypeScript 6.0** with strict configuration

## Development Commands

### Core Development
- `ng serve` or `npm start` - Start development server (http://localhost:4200)
- `ng build` or `npm run build` - Build for production
- `ng build --watch --configuration development` or `npm run watch` - Build in watch mode for development

### Testing
- `ng test` or `npm test` - Run unit tests with Vitest (jsdom)
- `ng test --no-watch` - Run them once

### Code Generation
- `ng generate component <name>` - Create new component
- `ng generate service <name>` - Create new service  
- `ng generate --help` - See all available schematics

## Architecture & Code Structure

### Application Bootstrap
- Entry point: `src/main.ts` using `bootstrapApplication()`
- Configuration: `src/app/app.config.ts` with providers
- Root component: `src/app/app.ts` (not `app.component.ts`)

### Component Architecture
- **Standalone components**: All components use `imports` array instead of NgModules
- **State**: `signal()`, `computed()`, `linkedSignal()`; two-way state with `model()`
- **Reads**: `rxResource()` with its dependencies in `params`; read it through `valueOr()` because `value()` throws on error, and show failures with `<app-load-error>`
- **Writes**: imperative, `firstValueFrom()` inside async handlers or the `submission.action` of a form
- **Forms**: Signal Forms (`form()`, `[formRoot]`, `[formField]`); no `FormsModule` or `ReactiveFormsModule`
- **Services**: `@Service()` instead of `@Injectable()`
- **RxJS** stays only for events (WebSocket, order/table sync), HTTP and timers
- **Component naming**: Uses `App` class name instead of `AppComponent`

### File Structure Patterns
- Component files: `*.ts`, `*.html`, `*.css` (separate files, not inline)
- Template files: Use `.html` extension 
- Style files: Use `.css` extension (not `.scss`)
- Component selector prefix: `app-`

### TypeScript Configuration
- **Strict mode enabled** with additional strict flags
- **Angular compiler strict options** enabled
- **Experimental decorators** enabled for Angular features

### Routing
- Uses Angular Router with `provideRouter(routes)`
- Routes defined in `src/app/app.routes.ts`
- Route params reach components as inputs (`withComponentInputBinding()`)

## Build Configuration
- **Production builds**: Optimized with budgets (500kB warning, 1MB error)
- **Development builds**: Source maps enabled, optimizations disabled
- **Assets**: Static files served from `public/` directory
- **Global styles**: `src/styles.css`

## Development Notes
- Uses the modern Angular application builder (`@angular/build:application`)
- Configured with Prettier for HTML formatting with Angular parser
- Browser target: Modern browsers supporting ES2022
