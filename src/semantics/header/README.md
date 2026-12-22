# Header (`src/semantics/header`)

The **Header** semantic component implements the **CAWebPublishing Design System** global site header (`header.global-header`). It is composed of four modular sub-sections, each with its own stylesheet, React component, HTML partial, and co-located `attributes.json` / `default-attributes.json` schema.

## Directory Structure

```text
src/semantics/header/
├── README.md                   # Header architecture & usage guide
├── header.jsx                  # Main <header className="global-header"> wrapper
├── header.html                 # Static HTML include wrapper
├── Header.stories.jsx          # Storybook stories & Controls configuration
├── styles.scss                 # Global header, skip-link & mobile-control base styles
├── branding/
│   ├── attributes.json         # Branding attribute schema
│   ├── default-attributes.json # Branding default values
│   ├── branding.jsx            # Organization banner logo, search form & mobile toggle
│   ├── branding.html           # Branding static HTML partial
│   └── styles.scss             # Branding & header search styles
├── mobile-controls/
│   ├── mobile-controls.jsx     # Mobile slide-over drawer (.mobile-controlled)
│   ├── mobile-controls.html    # Mobile controls static HTML partial
│   └── styles.scss             # Responsive mobile drawer & navigation overrides
├── navigation/
│   ├── attributes.json         # Navigation attribute schema (menu, items)
│   ├── default-attributes.json # Navigation default values
│   ├── navigation.jsx          # Primary navigation (Single Level, Drop Down, Mega Drop Down)
│   ├── navigation.html         # Navigation static HTML partial
│   └── styles.scss             # Desktop navigation, dropdown & megadropdown styles
└── utility-header/
    ├── attributes.json         # Utility Header attribute schema
    ├── default-attributes.json # Utility Header default values
    ├── utility-header.jsx      # Top utility bar, official tag & settings links
    ├── utility-header.html     # Utility Header static HTML partial
    └── styles.scss             # Utility Header styles
```

## Sub-Sections & Attributes

### 1. Utility Header (`utility-header/`)
Renders the top utility bar (`.utility-header`) with the CA.gov SVG logo, official tag, and right-aligned settings links or action buttons.

| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `officialTag` | `string` | `"Official CAWebPublishing Design System"` | Official tag text displayed next to the CA.gov logo |
| `caGovHref` | `string` | `"https://ca.gov"` | Destination URL for the CA.gov logo link |
| `caGovTitle` | `string` | `"CAWebPublishing Design System website"` | Accessible title attribute for the CA.gov logo link |
| `settingsLinks` | `array` | `[{ label: "Contact Us", href: "/contact", external: false }, { label: "Documentation", href: "https://ca.gov", external: true }]` | Links (`{ label, href, external, target }`) or buttons (`{ label, onClick }`) on the right |

### 2. Branding (`branding/`)
Renders the organization logo banner (`.header-organization-banner`), the header search bar (`.search-container` posting to `/serp`), and the mobile menu toggle button (`.mobile-control.toggle-menu`).

| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `logoSrc` | `string` | `"logo.png"` | Organization banner logo image URL |
| `logoAlt` | `string` | `"Organization Logo Alt text"` | Accessible alt text for the organization logo |
| `logoHref` | `string` | `"/"` | Destination URL for the organization logo link |
| `showSearch` | `boolean` | `true` | Toggles visibility of the header search form |

### 3. Mobile Controls (`mobile-controls/`)
Renders the collapsible mobile navigation drawer (`#mobile-controls.mobile-controlled.overlay.collapse.collapse-horizontal`) with its close button (`.ca-gov-icon-close-mark`), paired with the toggle button in `Branding`.

### 4. Navigation (`navigation/`)
Renders the primary navigation bar (`.navigation.border-bottom`) supporting three display modes and an empty-menu fallback (`"There is no Navigation Menu set"`).

| Attribute | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `menu` | `select` | `"singlelevel"` | Menu display mode: `"singlelevel"` (Single Level), `"dropdown"` (Drop Down), or `"megadropdown"` (Mega Drop Down) |
| `items` | `array` | `[]` | Array of link objects: `{ label, href, title, target, active, children: [{ label, href, title, target, active, description }] }` |

## Usage

### React / JSX
```jsx
import Header from './semantics/header/header';

<Header
  officialTag="Official CAWebPublishing Design System"
  caGovHref="https://ca.gov"
  caGovTitle="CAWebPublishing Design System website"
  logoSrc="logo.png"
  logoAlt="Organization Logo Alt text"
  logoHref="/"
  showSearch={true}
  menu="dropdown"
  items={[
    { label: 'CAWebPublishing', href: 'https://caweb.cdt.ca.gov', active: true },
    {
      label: 'CDT',
      href: 'https://cdt.ca.gov',
      children: [
        { label: 'Sub Item 1', href: '#', description: 'Sub links can have descriptions' },
        { label: 'Sub Item 2', href: '#', description: 'Sub links can have descriptions' },
      ],
    },
  ]}
/>
```

### Storybook Stories (`Header.stories.jsx`)
`Header.stories.jsx` aggregates `attributes.json` and `default-attributes.json` from `utility-header/`, `branding/`, and `navigation/` into categorized Storybook Controls and provides five ready-to-test stories:
- **`Header`** — Default header with interactive Controls for all sub-sections
- **`NoMenu`** — Empty `items` array displaying the warning fallback
- **`SingleLevel`** — Top-level links only
- **`DropDown`** — Standard Bootstrap dropdown sub-menus with link descriptions
- **`MegaDropDown`** — Full-width flex `.submenu` megadropdown layout
