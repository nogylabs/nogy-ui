# External HTTPS image layout (NG-517 Phase 3 fixture)

Bare import shape (promoted on save):

<img src="https://www.nogira.io/diagrams/migration-flow-v1.png" alt="Migration flow" width="500" />

Expected canonical after serialize:

<figure class="nogira-img-align-center">
  <img
    src="https://www.nogira.io/diagrams/migration-flow-v1.png"
    width="500"
    alt="Migration flow"
  />
</figure>

Resize/align/crop metadata must round-trip without `data-wiki-attachment-id`.
