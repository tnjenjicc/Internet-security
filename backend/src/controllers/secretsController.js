const db = require('../config/database');

const auditLog = require('../services/auditLog');
const honeypot = require('../services/honeypot');
const decryptionMonitor = require('../services/decryptionMonitor');
const policy = require('../services/policy');

exports.createSecret = async (req, res) => {
    //console.log('CREATE SECRET HIT');
    try {
        const {encryptedData, name, description} = req.body;
        const userId = req.user.userId;

        console.log('user id:', userId);

        if(!encryptedData) {
            return res.status(400).json({error: 'Missing encrypted date'});
        }

        const [result] = await db.execute(
            `insert into secrets (owner_id, encrypted_data, name, description, is_honeypot) values (?,?,?,?,?)`,
            [userId, encryptedData, name || 'Untitled', description || '', false]

        );
        
       await auditLog.log({
            userId,
            action: 'SECRED_CREATED',
            secretId: result.insertId,
            ipAddress: req.ip
        });

        res.status(201).json({
            message: 'Secret created',
            secretId: result.insertId
        });


    } catch(error) {
        console.error('Create secret error: ', error);
        res.status(500).json({error: 'Failed to create secret'});
    }
}




//get all secrets for user
exports.getSecrets = async (req, res) => {
  try {
    const userId = req.user.userId;


    const policies = await policy.getPolicies();
    const ROTATION_DAYS = policies.rotationDays;


    
    const [secrets] = await db.execute(
      `SELECT 
        id, 
        name, 
        description, 
        created_at, 
        updated_at,
        last_rotated,
        DATEDIFF(NOW(), last_rotated) as days_old
       FROM secrets 
       WHERE owner_id = ? AND is_honeypot = false 
       ORDER BY updated_at DESC`,
      [userId]
    );

    const secretsWithRotation = secrets.map(s => ({
      ...s,
      needsRotation: s.days_old >= ROTATION_DAYS,
      daysUntilRotation: ROTATION_DAYS - s.days_old
    }));

    res.json({ secrets: secretsWithRotation });

  } catch (error) {
    console.error('Get secrets error:', error);
    res.status(500).json({ error: 'Failed to retrieve secrets' });
  }
};

exports.getSecretById = async (req, res) => {
    try {
        const secretId = req.params.id;
        const userId = req.user.userId;

        const [secrets] = await db.execute(
            'select * from secrets where id = ?',
            [secretId]
        )

        if(secrets.length === 0) {
            return res.status(404).json({ error: 'Secret not found' });
        }

        const secret = secrets[0];

        //check honeypot
        if(await honeypot.checkAccess(secret, userId, req.ip)) {
            return res.status(403).json({ error: 'Access denied' });
        }

        //check ownership
        if(secret.owner_id !== userId) {
            //check if shared with usee
            const [shared] = await db.execute(
                'select * from shared_secrets where secret_id = ? and shared_with = ?',
                [secretId, userId]
            );

            if(shared.length === 0) {
                return res.status(403).json({ error: 'Access denied'});
            }

            await auditLog.log({
                userId,
                action: 'SECRET_READ_SHARED',
                secretId,
                ipAddress: req.ip
            });
            return res.json({
                secret: {
                    id: secret.id,
                    name: secret.name,
                    description: secret.description,
                    encryptedData: shared[0].encrypted_data, //rsa enkriptovano
                    isShared: true
                }
            });

            
        }

        await auditLog.log({
                userId,
                action: 'SECRET_READ',
                secretId,
                ipAddress: req.ip
            });

        res.json({
            secret: {
                id: secret.id,
                name: secret.name,
                description: secret.description,
                encryptedData: secret.encrypted_data,  //aes enkriptovano
                isShared: false
                }
            });

    } catch(error) {
        console.error('Get secrets error: ', error);
        res.status(500).json({error: 'Failed to retrieve secrets'});
    }
}







exports.reportFailedDecryption = async (req, res) => {
  try {
    const secretId = req.params.id;
    const userId = req.user.userId;
    const ipAddress = req.ip;

    //console.log(`failed decryption attempt -user: ${userId}, secret: ${secretId}, ip: ${ipAddress}`);


    
    await decryptionMonitor.logFailedDecryption(userId, secretId, ipAddress);

    
    await auditLog.log({
      userId,
      action: 'DECRYPTION_FAILED',
      secretId,
      ipAddress
    });

    res.json({ message: 'Reported' });

  } catch (error) {
    console.error('Report failed decryption error:', error);
    res.status(500).json({ error: 'Failed to report' });
  }
};




exports.updateSecret = async (req, res) => {
  try {
    const secretId = req.params.id;
    const userId = req.user.userId;
    const { encryptedData, name, description } = req.body;

    //check ownership
    const [secrets] = await db.execute(
      `SELECT * FROM secrets WHERE id = ? AND owner_id = ?`,
      [secretId, userId]
    );

    if (secrets.length === 0) {
      return res.status(403).json({ error: 'Access denied' });
    }

    //u[pdate with last_rotated reset
    await db.execute(
      `UPDATE secrets 
       SET encrypted_data = ?, 
           name = ?, 
           description = ?, 
           updated_at = NOW(),
           last_rotated = NOW()
       WHERE id = ?`,
      [encryptedData, name, description, secretId]
    );

    await auditLog.log({
      userId,
      action: 'SECRET_UPDATED',
      secretId,
      ipAddress: req.ip
    });

    res.json({ message: 'Secret updated' });

  } catch (error) {
    console.error('Update secret error:', error);
    res.status(500).json({ error: 'Failed to update secret' });
  }
};


exports.deleteSecret = async (req, res) => {
    try {
        const secretId = req.params.id;
        const userId = req.user.userId;

        //check ownership
        const [secrets] = await db.execute(
            `select * from secrets where id = ? and owner_id = ?`,
            [secretId, userId]
        );

        if(secrets.length === 0) {
            return res.status(403).json({ error: 'Access denied' });
        }

        await db.execute(
            `delete from secrets where id = ?`,
            [ secretId ]
        );
        await db.execute(
            `delete from shared_secrets where secret_id = ?`,
            [ secretId ]
        );

        await auditLog.log({
            userId,
            action: 'SECRET_DELETED',
            secretId,
            ipAddress: req.ip
        });

        res.json({ message: 'Secret deleted'});
    } catch(error) {
        console.error('Delete secret error: ', error);
        res.status(500).json({error: 'Failed to delete secret'});
    }
}


exports.shareSecret = async (req, res) => {
    try {
        const secretId = req.params.id;
        const userId = req.user.userId;
        const { recipientId, encryptedData } = req.body;

        //check if user is team lead or admin
        if(req.user.role !== 'team_lead' && req.user.role !== 'admin') {
            return res.status(403).json({ error: 'Only Team Leads can sgare secrets'});
        }

        //check ownership
        const [secrets] = await db.execute(
            `select * from secrets where id = ? and owner_id = ?`,
            [secretId, userId]
        );

        if(secrets.length === 0) {
            return res.status(403).json({ error: 'Access denied' });
        }

        //check if recipient exists
        const [recipients] = await db.execute(
            `select * from users where id = ?`,
            [recipientId]
        );

        //insert shared secreet
        await db.execute(
            `insert into shared_secrets (secret_id, shared_with, encrypted_data, shared_at)
            values (?,?,?,NOW())
            on duplicate key update encrypted_data = ?, shared_at = NOW()`,
            [ secretId, recipientId, encryptedData, encryptedData]
        );

        await auditLog.log({
            userId,
            action: 'SECRET_SHARED',
            secretId,
            metadata: { recipientId},
            ipAddress: req.ip
        });

        res.json({ message: 'Secret shared successfully'});

    } catch(error) {
        console.error('Share secret error: ', error);
        res.status(500).json({error: 'Failed to share secret'});
    }
}



exports.getUsersForSharing = async (req, res) => {
    try {
        const [users] = await db.execute(
            `SELECT id, username, role, public_key 
             FROM users 
             WHERE role = 'developer' 
             AND is_frozen = FALSE
             ORDER BY username ASC`
        );

        const formattedUsers = users.map(user => ({
            id: user.id,
            username: user.username,
            role: user.role,
            publicKey: user.public_key
        }));

        res.json({ users: formattedUsers });
    } catch (error) {
        console.error('Get users for sharing error:', error);
        res.status(500).json({ error: 'Failed to load users' });
    }
};


exports.getSharedSecrets = async (req, res) => {
    try {
        const userId = req.user.userId;

        const [sharedSecrets] = await db.execute(
            `select s.id, s.name, s.description, ss.shared_at, u.username as owner
            from shared_secrets ss
            join secrets s on ss.secret_id = s.id
            join users u on s.owner_id = u.id
            where ss.shared_with = ?
            order by ss.shared_at desc`,
            [userId]
        );

        res.json({ sharedSecrets });
    } catch(error) {
        console.error('Get shared secret error: ', error);
        res.status(500).json({error: 'Failed to retrieve shared secret'});
    }
}