import { SignJWT } from "jose"
import { SendToGhostError } from "src/errors"

export class JWT {
	#id: string
	#secret: Uint8Array
	constructor(token: string) {
		// Ghost access tokens are a combined ID and Secret split by a colon (:)
		if (!token.contains(":")) { throw new Error(SendToGhostError.invalidAccessToken) }
		const splitToken = token.split(":")
		if (splitToken.length == 2) { 
			this.#id = splitToken[0]
			this.#secret = this.#hexStringToBinary(splitToken[1])
		 } else { throw new Error(SendToGhostError.invalidAccessToken) }
	}
	
	async token() {
		const jwt = await new SignJWT()
			.setProtectedHeader({
				alg: 'HS256',
				typ: "JWT",
				kid: this.#id
				
			})
			.setIssuedAt()
			.setAudience("/admin/")
			.setExpirationTime("2 minutes")
			.sign(this.#secret)
			
		return jwt
	}
	
	#hexStringToBinary(hex: string): Uint8Array {
		const expectedLength = (hex.length / 2)
		const binary = Uint8Array.from(hex.match(/[0-9a-f]{2}/g)!.map(byte => {
			return parseInt(byte, 16)
		}))
		if (binary.length == expectedLength) {
			return binary
		} else {
			throw new Error(SendToGhostError.jwtInvalidHex)
		}
	}
}