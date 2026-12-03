# PQCScanX Launch Content

Live site: https://pqc-web.onrender.com/
Source: https://github.com/OpenScanAI/pqc-web

---

## Tweet (279 characters)

Quantum computers will break RSA and elliptic curves - and attackers are already recording encrypted traffic to decrypt later.

We built PQCScanX: enter any domain, get a live TLS handshake scan, an A-C readiness grade, the evidence behind it, and a PDF report.

Free. Open source.

https://pqc-web.onrender.com/

---

## Blog Post

### Your TLS is probably not ready for quantum computers. Now you can check in seconds.

There's a quiet deadline attached to the internet's encryption. A sufficiently powerful quantum computer running Shor's algorithm would break RSA and elliptic-curve cryptography - the math underneath nearly every TLS connection today. That machine doesn't exist yet, but adversaries don't need it to exist. They can record your encrypted traffic right now and decrypt it years later when the hardware catches up. Security teams call this "harvest now, decrypt later," and it means the clock started ticking before most organizations even knew there was one.

The good news: the fix for live traffic already exists. Modern TLS can negotiate a **hybrid key exchange** - classical X25519 combined with ML-KEM-768, the lattice-based algorithm NIST standardized as FIPS 203 in August 2024. If either half of the pair holds, the connection holds. Chrome ships it by default. Cloudflare deploys it at its edge. OpenSSL 3.5 brought it to every stack built on the world's most common TLS library.

The bad news: most sites simply haven't turned it on.

### So we built PQCScanX

PQCScanX is a free, open-source post-quantum readiness platform. Enter a public domain and it probes the real TLS handshake - not a simulation, not a checklist - and answers the questions that matter:

- **Which protocol versions are accepted?** TLS 1.0 and 1.1 are deprecated and should be long gone. We test each version in isolation so nothing is assumed.
- **What key exchange is negotiated?** We force two separate probes - one client offering only classical X25519, one offering only hybrid X25519MLKEM768 - so support is proven, not guessed.
- **What signed the certificate?** RSA and ECDSA are classical. Public CAs don't issue ML-DSA certificates yet, and replacing working certificates early is a mistake. We tell you what you actually have.
- **What's in front?** Cloudflare, Netlify, and other edges are detected so fixes land in the right dashboard.

Every scan ends in a grade - A, B, or C - with a 0-100 score, a detailed evidence table showing exactly why each conclusion was reached, and action lists (Drop, Upgrade, Later, Already fine) plus a downloadable PDF report you can hand to your team, your manager, or your auditor.

### Honest about scope

One thing we say loudly and print in every report: hybrid key exchange on the public handshake is one layer of readiness. It does not make a domain "quantum-safe." Certificates, internal services, VPNs, SSH, and stored data all need separate work. PQCScanX measures the layer that matters first - and measures it correctly.

### Beyond the scanner

The platform also includes a searchable **PQC intelligence feed** (standards moves, advisories, and ecosystem news with sources), an **algorithm explorer** covering ML-KEM, ML-DSA, SLH-DSA and the hybrid groups, a **migration roadmap** from discovery to verification, and a developer API you can drop into CI pipelines.

### Try it

Enter your domain at https://pqc-web.onrender.com/ - takes about ten seconds. The code is open at https://github.com/OpenScanAI/pqc-web.

If your grade is B, the fix is usually one CDN setting away. If it's A, congratulations - and we'll see you at the next scheduled re-scan, because posture drifts.

The quantum era doesn't send a calendar invite. Check your readiness before it arrives.
