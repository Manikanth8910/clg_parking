# Demo Accounts Login Page - Visual Layout

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                                                                             │
│                           Demo Accounts                                     │
│                                                                             │
├─────────────────┬─────────────────┬─────────────────────────────────────────┤
│                 │                 │                                         │
│  ╔═══════════╗  │  ╔═══════════╗  │  ╔═══════════╗                          │
│  ║  [SHIELD] ║  │  ║ [USERCHK] ║  │  ║  [GRADCAP]║                          │
│  ║  Purple   ║  │  ║   Blue    ║  │  ║   Green   ║                          │
│  ╚═══════════╝  │  ╚═══════════╝  │  ╚═══════════╝                          │
│                 │                 │                                         │
│  Super Admin    │ Security Staff  │    Faculty                              │
│  Full access    │ Vehicle verify  │  Faculty access                         │
│                 │                 │                                         │
│  ┌───────────┐  │  ┌───────────┐  │  ┌───────────┐                          │
│  │Email      │  │  │Email      │  │  │Email      │                          │
│  │superadmin@│  │  │security@  │  │  │faculty@   │                          │
│  │demo.com[📋]│  │  │demo.com[📋]│  │  │demo.com[📋]│                          │
│  └───────────┘  │  └───────────┘  │  └───────────┘                          │
│                 │                 │                                         │
│  ┌───────────┐  │  ┌───────────┐  │  ┌───────────┐                          │
│  │Password   │  │  │Password   │  │  │Password   │                          │
│  │superadmin │  │  │security[📋]│  │  │faculty [📋]│                          │
│  │      [📋] │  │  └───────────┘  │  └───────────┘                          │
│  └───────────┘  │                 │                                         │
│                 │  [Use Demo]     │  [Use Demo]                             │
│  [Use Demo]     │   Account       │   Account                               │
│   Account       │                 │                                         │
│                 │                 │                                         │
└─────────────────┴─────────────────┴─────────────────────────────────────────┘

              ⚠️ Demo accounts are only visible in development mode

┌─────────────────────────────────────────────────────────────────────────────┐
│                                                                             │
│                            Welcome Back                                     │
│                 Sign in to your VNR VJIET Smart Parking System             │
│                                                                             │
│   Email Address                                                             │
│   ┌────────────────────────────────────────────────────────────────────┐   │
│   │ [✉️] Enter your email                                               │   │
│   └────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│   Password                                                                  │
│   ┌────────────────────────────────────────────────────────────────────┐   │
│   │ [🔒] Enter your password                                      [👁️] │   │
│   └────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│   ┌────────────────────────────────────────────────────────────────────┐   │
│   │                         Sign In                                     │   │
│   └────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│                            ───── or ─────                                   │
│                                                                             │
│   ┌────────────────────────────────────────────────────────────────────┐   │
│   │  [G] Continue with Google                                           │   │
│   └────────────────────────────────────────────────────────────────────┘   │
│                                                                             │
│              Don't have an account? Sign up here                            │
│         For password issues, contact your security guard or admin.          │
│                                                                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Color Scheme

### Demo Card Gradients
- **Super Admin**: Purple (#8B5CF6 → #7C3AED)
- **Security Staff**: Blue (#3B82F6 → #2563EB)
- **Faculty**: Green (#10B981 → #059669)

### UI Elements
- **Background**: Gradient from vnr-blue/5 to vnr-blue-muted/10
- **Cards**: Glass morphism effect with vnr-blue/20 border
- **Hover**: Border changes to vnr-blue/40 with shadow
- **Active**: Scale down to 95% on click

## Interactions

### Hover Effects
1. **Demo Cards**: Border color intensifies, shadow appears
2. **Copy Buttons**: Fade in from 0% to 100% opacity
3. **Use Demo Button**: Slight opacity change

### Click Actions
1. **Use Demo Account**: 
   - Fills email and password fields
   - Shows toast: "Demo Credentials Loaded"
   - Focus moves to Sign In button

2. **Copy Buttons**:
   - Copies text to clipboard
   - Icon changes from Copy to Check (green)
   - Shows toast: "Email/Password copied to clipboard"
   - Reverts after 2 seconds

3. **Sign In**:
   - Validates credentials via API
   - Shows loading state
   - Redirects to role selection on success

## Responsive Behavior

### Desktop (1024px+)
```
[Super Admin] [Security Staff] [Faculty]
         [Login Form Below]
```

### Tablet (768px - 1023px)
```
[Super Admin] [Security Staff]
         [Faculty]
    [Login Form Below]
```

### Mobile (< 768px)
```
    [Super Admin]
    [Security Staff]
       [Faculty]
   [Login Form Below]
```

## Accessibility Features

### Keyboard Navigation
- Tab through demo cards
- Tab to "Use Demo Account" buttons
- Tab to email/password copy buttons
- Tab through login form fields
- Enter to submit form

### Screen Readers
- Role descriptions announced
- Button purposes clear
- Form labels properly associated
- Toast notifications accessible

### Visual Indicators
- Focus rings on interactive elements
- Clear color contrasts
- Icon + text labels
- Hover states visible

## Animation Timings
- **Fade In**: 300ms ease
- **Scale**: 200ms ease
- **Copy Icon Change**: Instant
- **Toast Duration**: 2000ms
- **Hover Transition**: 300ms

## Toast Notifications

### Success Messages
```
✅ Demo Credentials Loaded
   Click Sign In to continue

✅ Copied!
   Email copied to clipboard

✅ Copied!
   Password copied to clipboard
```

### Error Messages
```
❌ Login Failed
   Invalid credentials

❌ Validation Error
   Please fill in all fields
```

---

**Design System**: Shadcn/ui + Tailwind CSS
**Icons**: Lucide React
**Animations**: Tailwind transitions
**Responsive**: Mobile-first approach
