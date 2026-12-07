# Public SIGMA cardiology endpoint

This endpoint is intentionally deployed before switching the public HTML form.

## Required Firebase secrets

Set both values in the Firebase project; never commit them to Git:

```bash
firebase use hospitalsaojose-7819b
firebase functions:secrets:set SIGMA_CARDIO_ACCESS_CODE
firebase functions:secrets:set SIGMA_CARDIO_TOKEN_SECRET
```

Use a long, random value for `SIGMA_CARDIO_TOKEN_SECRET`. The access code is the shared institutional code that authorized staff enter on the public form.

## Deploy

From the repository root, with Firebase CLI authenticated and permission to deploy to project `hospitalsaojose-7819b`:

```bash
firebase deploy --only functions:sigmaCardioPublic
```

The endpoint URL will be:

`https://southamerica-east1-hospitalsaojose-7819b.cloudfunctions.net/sigmaCardioPublic`

## API

POST JSON:
- `{ "action": "list", "accessCode": "..." }` returns sectors and a list containing only sector, bed, initials and an opaque selection token.
- `{ "action": "submit", "accessCode": "...", "request": { "selectionId": "...", "dataSolicitacao": "YYYY-MM-DD", "tipoAvaliacao": "...", "solicitante": "...", "funcao": "...", "motivo": "..." } }` revalidates the current occupied bed server-side and creates the existing `solicitacoes_especialidades` record.

The static form must only be switched to this endpoint after successful deployment and a test against a non-production/test record. Then remove public Firestore create permission for this collection and deploy the Firestore rules. Do not expose `hospital/dados` to unauthenticated clients.
