package usecase

import (
	"context"
	"fmt"

	"github.com/fardannozami/whatsapp-gateway/internal/domain"
)

type UpdateMentionUsecase struct {
	repo domain.ReportRepository
}

func NewUpdateMentionUsecase(repo domain.ReportRepository) *UpdateMentionUsecase {
	return &UpdateMentionUsecase{repo: repo}
}

func (uc *UpdateMentionUsecase) Execute(ctx context.Context, userID string, allowMention bool) (string, error) {
	updated, err := uc.repo.UpdateAllowMention(ctx, userID, allowMention)
	if err != nil {
		return "", err
	}
	if !updated {
		return "", fmt.Errorf("user tidak ditemukan")
	}

	if allowMention {
		return "Izin mention untuk pengingat WhatsApp sudah diaktifkan.", nil
	}
	return "Izin mention untuk pengingat WhatsApp sudah dinonaktifkan.", nil
}
